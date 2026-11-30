import type { IDataObject } from 'n8n-workflow';
import { describe, expect, it, vi } from 'vitest';

vi.mock('n8n-workflow', async (importOriginal) => {
	const actual = await importOriginal<typeof import('n8n-workflow')>();
	return { ...actual, sleep: vi.fn(async () => undefined) };
});

import { Framera } from '../nodes/Framera/Framera.node';
import { fakeContext, queuedJob, succeededJob } from './helpers';

const film = (extra: IDataObject = {}): IDataObject => ({
	resource: 'film',
	operation: 'createFromText',
	prompt: 'A fox crosses a snowy field at dawn',
	durationSeconds: 10,
	...extra,
});

function axiosError(status: number, code: string, message: string): Error {
	const error = new Error(`Request failed with status code ${status}`) as Error & IDataObject;
	error.response = { status, data: { error: { code, message, details: null } } };
	return error;
}

describe('Framera node', () => {
	it('creates a film and waits for the finished job', async () => {
		const { ctx, http } = fakeContext({
			params: film({ options: { pollInterval: 5, idempotencyKey: 'exec-1-0' } }),
			responses: [queuedJob('f1'), queuedJob('f1', { status: 'running' }), succeededJob('f1')],
		});
		const [out] = await new Framera().execute.call(ctx);
		expect(out).toHaveLength(1);
		expect(out[0].json).toMatchObject({ id: 'f1', status: 'succeeded' });
		expect(out[0].pairedItem).toEqual({ item: 0 });

		const create = http.mock.calls[0][1] as IDataObject;
		expect(create).toMatchObject({
			method: 'POST',
			url: 'https://api.framera.ai/v1/videos',
			body: { prompt: 'A fox crosses a snowy field at dawn', durationSeconds: 10 },
		});
		expect(create.headers).toHaveProperty('Idempotency-Key', 'exec-1-0');
		expect(http.mock.calls[1][1]).toMatchObject({
			method: 'GET',
			url: 'https://api.framera.ai/v1/jobs/f1',
		});
		expect((http.mock.calls[1][1] as IDataObject).headers).not.toHaveProperty('Idempotency-Key');
		expect(http).toHaveBeenCalledTimes(3);
	});

	it('returns the queued job when Wait for Result is off', async () => {
		const { ctx, http } = fakeContext({
			params: film({ waitForResult: false }),
			responses: [queuedJob('f2')],
		});
		const [out] = await new Framera().execute.call(ctx);
		expect(out[0].json).toMatchObject({ id: 'f2', status: 'queued' });
		expect(http).toHaveBeenCalledTimes(1);
		expect((http.mock.calls[0][1] as IDataObject).headers).not.toHaveProperty('Idempotency-Key');
	});

	it('fails the item when the job fails', async () => {
		const { ctx } = fakeContext({
			params: film(),
			responses: [
				queuedJob('f3'),
				{
					...queuedJob('f3'),
					status: 'failed',
					error: { code: 'generation_failed', message: 'Generation failed' },
				},
			],
		});
		await expect(new Framera().execute.call(ctx)).rejects.toThrow(
			'Framera job f3 failed: Generation failed',
		);
	});

	it('passes a failed job on with Continue On Fail', async () => {
		const failed = {
			...queuedJob('f4'),
			status: 'failed',
			error: { code: 'generation_failed', message: 'x' },
		};
		const { ctx } = fakeContext({
			params: film(),
			continueOnFail: true,
			responses: [queuedJob('f4'), failed],
		});
		const [out] = await new Framera().execute.call(ctx);
		expect(out[0].json).toMatchObject({ id: 'f4', status: 'failed' });
	});

	it('maps an API error to the API message (401 with a wrong key)', async () => {
		const { ctx } = fakeContext({
			params: { resource: 'account', operation: 'getBalance' },
			responses: [axiosError(401, 'unauthorized', 'Invalid API key')],
		});
		await expect(new Framera().execute.call(ctx)).rejects.toMatchObject({
			message: 'Invalid API key',
			httpCode: '401',
		});
	});

	it('Continue On Fail turns an API error into an error item and goes on', async () => {
		const { ctx } = fakeContext({
			params: [film({ waitForResult: false }), film({ waitForResult: false })],
			continueOnFail: true,
			responses: [
				axiosError(402, 'insufficient_balance', 'Your balance is too low'),
				queuedJob('ok'),
			],
		});
		const [out] = await new Framera().execute.call(ctx);
		expect(out).toEqual([
			{ json: { error: 'Your balance is too low' }, pairedItem: { item: 0 } },
			{ json: expect.objectContaining({ id: 'ok' }), pairedItem: { item: 1 } },
		]);
	});

	it('runs one request per input item', async () => {
		const { ctx, http } = fakeContext({
			params: [
				{
					resource: 'swap',
					operation: 'create',
					video: 'upload_v',
					image: 'upload_a',
					waitForResult: false,
				},
				{
					resource: 'swap',
					operation: 'create',
					video: 'upload_v',
					image: 'upload_b',
					waitForResult: false,
				},
			],
			responses: [queuedJob('s1'), queuedJob('s2')],
		});
		const [out] = await new Framera().execute.call(ctx);
		expect(out.map((o) => o.json.id)).toEqual(['s1', 's2']);
		expect((http.mock.calls[1][1] as IDataObject).body).toEqual({
			video: 'upload_v',
			image: 'upload_b',
		});
	});

	it('lists jobs across pages up to the limit', async () => {
		const page = (ids: string[], hasMore: boolean) => ({
			object: 'list',
			data: ids.map((id) => ({ id, object: 'job', status: 'succeeded' })),
			hasMore,
		});
		const { ctx, http } = fakeContext({
			params: { resource: 'job', operation: 'list', returnAll: true, filters: { type: 'video' } },
			responses: [page(['a', 'b'], true), page(['c'], false)],
		});
		const [out] = await new Framera().execute.call(ctx);
		expect(out.map((o) => o.json.id)).toEqual(['a', 'b', 'c']);
		expect(http.mock.calls[0][1]).toMatchObject({
			url: 'https://api.framera.ai/v1/jobs',
			qs: { limit: 100, type: 'video' },
		});
		expect(http.mock.calls[1][1]).toMatchObject({
			qs: { limit: 100, type: 'video', starting_after: 'b' },
		});

		const limited = fakeContext({
			params: { resource: 'job', operation: 'list', returnAll: false, limit: 2 },
			responses: [page(['a', 'b'], true)],
		});
		const [few] = await new Framera().execute.call(limited.ctx);
		expect(few).toHaveLength(2);
		expect(limited.http).toHaveBeenCalledTimes(1);
		expect(limited.http.mock.calls[0][1]).toMatchObject({ qs: { limit: 2 } });
	});

	it('cancels a job and gets a quote without waiting', async () => {
		const cancel = fakeContext({
			params: { resource: 'job', operation: 'cancel', jobId: 'q1' },
			responses: [{ ...queuedJob('q1'), status: 'cancelled' }],
		});
		const [cancelled] = await new Framera().execute.call(cancel.ctx);
		expect(cancelled[0].json.status).toBe('cancelled');
		expect(cancel.http.mock.calls[0][1]).toMatchObject({
			method: 'POST',
			url: 'https://api.framera.ai/v1/jobs/q1/cancel',
		});

		const quote = fakeContext({
			params: {
				resource: 'account',
				operation: 'getQuote',
				quoteProduct: 'video',
				quoteBody: '{"prompt":"x","durationSeconds":10}',
			},
			responses: [{ object: 'quote', product: 'video', price: { amount: 1, currency: 'usd' } }],
		});
		const [quoted] = await new Framera().execute.call(quote.ctx);
		expect(quoted[0].json.object).toBe('quote');
		expect(quote.http.mock.calls[0][1]).toMatchObject({
			method: 'POST',
			url: 'https://api.framera.ai/v1/quotes',
			body: { product: 'video', body: { prompt: 'x', durationSeconds: 10 } },
		});
	});

	it('reports a bad quote body as a node error', async () => {
		const { ctx, http } = fakeContext({
			params: {
				resource: 'account',
				operation: 'getQuote',
				quoteProduct: 'video',
				quoteBody: '{oops',
			},
		});
		await expect(new Framera().execute.call(ctx)).rejects.toThrow(
			'Request Body must be valid JSON',
		);
		expect(http).not.toHaveBeenCalled();
	});

	it('loads image models and voices for the dropdowns', async () => {
		const models = {
			object: 'list',
			image: [
				{ id: 'nano-banana-pro', name: 'Nano Banana Pro', paused: false },
				{ id: 'flux-2', name: 'Flux 2', paused: true },
			],
			audio: [
				{
					operation: 'speech',
					voices: [
						{ id: 'v2', name: 'Zed', language: 'English' },
						{ id: 'v1', name: 'Ann', language: 'Spanish' },
					],
				},
				{
					operation: 'voice-change',
					voices: [{ id: 'deep', name: 'Deep', description: 'A deep voice' }],
				},
			],
		};
		const { ctx } = fakeContext({ params: {}, responses: [models, models, models] });
		const node = new Framera();
		const loaders = node.methods.loadOptions;
		expect(await loaders.getImageModels.call(ctx as never)).toEqual([
			{ name: 'Flux 2 (paused)', value: 'flux-2' },
			{ name: 'Nano Banana Pro', value: 'nano-banana-pro' },
		]);
		expect(await loaders.getSpeechVoices.call(ctx as never)).toEqual([
			{ name: 'Ann (Spanish)', value: 'v1' },
			{ name: 'Zed (English)', value: 'v2' },
		]);
		expect(await loaders.getVoiceChangeVoices.call(ctx as never)).toEqual([
			{ name: 'Deep', value: 'deep', description: 'A deep voice' },
		]);
	});
});
