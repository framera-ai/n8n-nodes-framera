import type { IDataObject } from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';
import { describe, expect, it, vi } from 'vitest';

import {
	assertJobSucceeded,
	describeApiError,
	frameraApiRequest,
	parseApiError,
	toNodeApiError,
	waitForJob,
} from '../nodes/Framera/GenericFunctions';
import { fakeContext, node, queuedJob, succeededJob } from './helpers';

const apiBody = (code: string, message: string, details: unknown = null) => ({
	error: { code, message, details },
});

/** What axios throws for an HTTP error answer. */
function axiosError(status: number, data: unknown): Error {
	const error = new Error(`Request failed with status code ${status}`) as Error & IDataObject;
	error.response = { status, data } as IDataObject;
	return error;
}

describe('parseApiError', () => {
	it('reads an axios-style error', () => {
		expect(parseApiError(axiosError(401, apiBody('unauthorized', 'Invalid API key')))).toEqual({
			status: 401,
			code: 'unauthorized',
			message: 'Invalid API key',
			details: undefined,
		});
	});

	it('reads the NodeApiError that n8n request helpers throw', () => {
		const wrapped = new NodeApiError(
			node,
			axiosError(402, apiBody('insufficient_balance', 'Top up first', { required: 5 })) as never,
		);
		const parsed = parseApiError(wrapped);
		expect(parsed).toMatchObject({
			status: 402,
			code: 'insufficient_balance',
			message: 'Top up first',
		});
		expect(parsed?.details).toEqual({ required: 5 });
	});

	it('reads a request-style error with a JSON string body', () => {
		expect(
			parseApiError({
				statusCode: 404,
				error: JSON.stringify(apiBody('not_found', 'Job not found')),
			}),
		).toMatchObject({ status: 404, code: 'not_found', message: 'Job not found' });
	});

	it('returns status only for a non-API body, and null for a network error', () => {
		expect(parseApiError(axiosError(502, '<html>Bad gateway</html>'))).toEqual({
			status: 502,
			code: undefined,
			message: undefined,
			details: undefined,
		});
		expect(parseApiError(new Error('getaddrinfo ENOTFOUND'))).toBeNull();
	});
});

describe('toNodeApiError', () => {
	it('uses the API message and lists invalid fields', () => {
		const error = toNodeApiError(
			node,
			axiosError(
				400,
				apiBody('invalid_request', 'Invalid request', {
					issues: [{ path: 'durationSeconds', message: 'Expected number, received string' }],
				}),
			),
			3,
		);
		expect(error).toBeInstanceOf(NodeApiError);
		expect(error.message).toBe('Invalid request');
		expect(error.httpCode).toBe('400');
		expect(error.description).toContain('Code: invalid_request');
		expect(error.description).toContain('durationSeconds: Expected number, received string');
		expect(error.context.itemIndex).toBe(3);
	});

	it('keeps the API message for a 401 instead of a generic one', () => {
		const error = toNodeApiError(node, axiosError(401, apiBody('unauthorized', 'Invalid API key')));
		expect(error.message).toBe('Invalid API key');
		expect(error.httpCode).toBe('401');
	});

	it('passes other errors through as NodeApiError', () => {
		const error = toNodeApiError(node, new Error('socket hang up'));
		expect(error).toBeInstanceOf(NodeApiError);
		expect(error.message).toContain('socket hang up');
	});

	it('describeApiError prints details that are not issues', () => {
		expect(
			describeApiError({ code: 'permission_denied', details: { reason: 'key_monthly_limit' } }),
		).toBe('Code: permission_denied\n{"reason":"key_monthly_limit"}');
	});
});

describe('frameraApiRequest', () => {
	it('sends JSON to the credential base URL with the Framera credential', async () => {
		const { ctx, http } = fakeContext({
			params: {},
			responses: [{ object: 'balance', available: 12 }],
			credentials: { apiKey: 'fr_live_x', baseUrl: 'https://api.example.test/' },
		});
		const result = await frameraApiRequest.call(
			ctx,
			'POST',
			'/v1/videos',
			{ prompt: 'x' },
			undefined,
			{
				'Idempotency-Key': 'k1',
			},
		);
		expect(result).toEqual({ object: 'balance', available: 12 });
		expect(http).toHaveBeenCalledTimes(1);
		const [credential, request] = http.mock.calls[0];
		expect(credential).toBe('frameraApi');
		expect(request).toMatchObject({
			method: 'POST',
			url: 'https://api.example.test/v1/videos',
			json: true,
			body: { prompt: 'x' },
			headers: { Accept: 'application/json', 'Idempotency-Key': 'k1' },
		});
		expect((request as IDataObject).headers).toHaveProperty(
			'User-Agent',
			'n8n-nodes-framera/0.1.0',
		);
		expect(request).not.toHaveProperty('qs');
	});

	it('falls back to the default base URL and maps errors', async () => {
		const { ctx, http } = fakeContext({
			params: {},
			credentials: { apiKey: 'fr_live_x' },
			responses: [
				axiosError(
					403,
					apiBody('permission_denied', 'This key cannot make films', { reason: 'key_permission' }),
				),
			],
		});
		await expect(
			frameraApiRequest.call(ctx, 'GET', '/v1/jobs', undefined, { limit: 5 }),
		).rejects.toMatchObject({
			message: 'This key cannot make films',
			httpCode: '403',
		});
		expect(http.mock.calls[0][1]).toMatchObject({
			url: 'https://api.framera.ai/v1/jobs',
			qs: { limit: 5 },
		});
	});
});

describe('waitForJob', () => {
	const settings = (extra: IDataObject = {}) => ({
		intervalSeconds: 10,
		timeoutSeconds: 1800,
		sleepFn: vi.fn(async () => undefined),
		...extra,
	});

	it('polls until the job succeeds', async () => {
		const { ctx, http } = fakeContext({
			params: {},
			responses: [queuedJob('j1', { status: 'running' }), succeededJob('j1')],
		});
		const s = settings();
		const job = await waitForJob.call(ctx, queuedJob('j1') as never, s);
		expect(job.status).toBe('succeeded');
		expect(http).toHaveBeenCalledTimes(2);
		expect(http.mock.calls[0][1]).toMatchObject({
			method: 'GET',
			url: 'https://api.framera.ai/v1/jobs/j1',
		});
		expect(s.sleepFn).toHaveBeenCalledWith(10_000);
	});

	it('does not poll a job that has already finished', async () => {
		const { ctx, http } = fakeContext({ params: {} });
		const job = await waitForJob.call(ctx, succeededJob('j1') as never, settings());
		expect(job.status).toBe('succeeded');
		expect(http).not.toHaveBeenCalled();
	});

	it('returns failed and cancelled jobs as they are', async () => {
		const { ctx } = fakeContext({
			params: {},
			responses: [
				{
					...queuedJob('j1'),
					status: 'failed',
					error: { code: 'generation_failed', message: 'No luck' },
				},
			],
		});
		const job = await waitForJob.call(ctx, queuedJob('j1') as never, settings());
		expect(job.status).toBe('failed');
	});

	it('gives up after the timeout', async () => {
		let clock = 0;
		const { ctx } = fakeContext({
			params: {},
			responses: [queuedJob('j1', { status: 'running' }), queuedJob('j1', { status: 'running' })],
		});
		const s = settings({
			timeoutSeconds: 25,
			now: () => clock,
			sleepFn: vi.fn(async (ms: number) => {
				clock += ms;
			}),
		});
		await expect(waitForJob.call(ctx, queuedJob('j1') as never, s)).rejects.toThrow(
			/Framera job j1 is still running/,
		);
		expect(s.sleepFn).toHaveBeenCalledTimes(2);
	});

	it('rides over a few transient poll errors', async () => {
		const { ctx, http } = fakeContext({
			params: {},
			responses: [
				axiosError(503, apiBody('server_error', 'Try again')),
				new Error('ECONNRESET'),
				succeededJob('j1'),
			],
		});
		const job = await waitForJob.call(ctx, queuedJob('j1') as never, settings());
		expect(job.status).toBe('succeeded');
		expect(http).toHaveBeenCalledTimes(3);
	});

	it('stops on a client error or too many transient errors', async () => {
		const notFound = fakeContext({
			params: {},
			responses: [axiosError(404, apiBody('not_found', 'Job not found'))],
		});
		await expect(
			waitForJob.call(notFound.ctx, queuedJob('j1') as never, settings()),
		).rejects.toThrow('Job not found');

		const flaky = fakeContext({
			params: {},
			responses: [1, 2, 3].map(() => axiosError(500, apiBody('server_error', 'Down'))),
		});
		await expect(
			waitForJob.call(flaky.ctx, queuedJob('j1') as never, settings({ maxPollErrors: 2 })),
		).rejects.toThrow('Down');
	});
});

describe('assertJobSucceeded', () => {
	it('passes a succeeded job and throws with the job error otherwise', () => {
		expect(() => assertJobSucceeded(node, succeededJob('j1') as never)).not.toThrow();
		const failed = {
			...queuedJob('j2'),
			status: 'failed',
			error: { code: 'content_refused', message: 'Not allowed' },
		};
		expect(() => assertJobSucceeded(node, failed as never)).toThrow(NodeOperationError);
		expect(() => assertJobSucceeded(node, failed as never)).toThrow(
			'Framera job j2 failed: Not allowed',
		);
		expect(() =>
			assertJobSucceeded(node, { ...queuedJob('j3'), status: 'cancelled' } as never),
		).toThrow('Framera job j3 cancelled: the job was cancelled');
	});
});
