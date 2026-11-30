import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	INode,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError, sleep } from 'n8n-workflow';

import { TERMINAL_STATUSES } from './builders';

export const DEFAULT_BASE_URL = 'https://api.framera.ai';
/** Kept in step with package.json (a test checks it). */
export const PACKAGE_VERSION = '0.1.0';

type FrameraContext = IExecuteFunctions | ILoadOptionsFunctions;

export interface FrameraJob extends IDataObject {
	id: string;
	status: string;
}

/* ------------------------------------------------------------------ errors */

export interface ParsedApiError {
	status?: number;
	code?: string;
	message?: string;
	details?: unknown;
}

const asRecord = (value: unknown): IDataObject | undefined => {
	if (typeof value === 'string') {
		try {
			const parsed = JSON.parse(value);
			return parsed && typeof parsed === 'object' ? (parsed as IDataObject) : undefined;
		} catch {
			return undefined;
		}
	}
	return value && typeof value === 'object' ? (value as IDataObject) : undefined;
};

/**
 * Finds the API's `{ error: { code, message, details } }` and the HTTP status in whatever the
 * n8n request helper threw: an n8n NodeApiError (body in `context.data`, original in `cause`),
 * an Axios-style error (`response.data`, `response.status`) or a request-style error
 * (`error`, `statusCode`).
 */
export function parseApiError(error: unknown): ParsedApiError | null {
	const err = asRecord(error);
	if (!err) return null;
	const cause = asRecord(err.cause);
	const context = asRecord(err.context);
	const response = asRecord(err.response);
	const causeResponse = asRecord(cause?.response);

	const bodies = [
		context?.data,
		response?.data,
		response?.body,
		causeResponse?.data,
		causeResponse?.body,
		err.error,
		cause?.error,
		err.description,
	];
	let apiError: IDataObject | undefined;
	for (const candidate of bodies) {
		const body = asRecord(candidate);
		const inner = asRecord(body?.error);
		if (inner && typeof inner.message === 'string') {
			apiError = inner;
			break;
		}
	}

	const statuses = [
		err.httpCode,
		response?.status,
		err.statusCode,
		causeResponse?.status,
		cause?.statusCode,
		cause?.status,
	];
	let status: number | undefined;
	for (const candidate of statuses) {
		const n = Number(candidate);
		if (candidate !== null && candidate !== undefined && Number.isInteger(n) && n >= 100) {
			status = n;
			break;
		}
	}

	if (!apiError && status === undefined) return null;
	return {
		status,
		code: typeof apiError?.code === 'string' ? apiError.code : undefined,
		message: typeof apiError?.message === 'string' ? apiError.message : undefined,
		details: apiError?.details ?? undefined,
	};
}

/** A readable description from the error code and details (field issues, balance, reason). */
export function describeApiError(parsed: ParsedApiError): string | undefined {
	const parts: string[] = [];
	if (parsed.code) parts.push(`Code: ${parsed.code}`);
	const details = asRecord(parsed.details);
	const issues = Array.isArray(details?.issues) ? (details?.issues as IDataObject[]) : [];
	for (const issue of issues) {
		const path = issue.path ? `${issue.path}: ` : '';
		parts.push(`${path}${String(issue.message ?? '')}`);
	}
	if (details && !issues.length) parts.push(JSON.stringify(details));
	return parts.length ? parts.join('\n') : undefined;
}

/** An n8n NodeApiError carrying the Framera API's own message. */
export function toNodeApiError(node: INode, error: unknown, itemIndex?: number): NodeApiError {
	const parsed = parseApiError(error);
	if (!parsed?.message) {
		if (error instanceof NodeApiError) return error;
		return new NodeApiError(node, (asRecord(error) ?? { message: String(error) }) as JsonObject, {
			itemIndex,
		});
	}
	const httpCode = parsed.status !== undefined ? String(parsed.status) : undefined;
	return new NodeApiError(
		node,
		{
			message: parsed.message,
			code: parsed.code ?? null,
			details: (parsed.details ?? null) as JsonObject,
			httpCode: httpCode ?? null,
		},
		{
			message: parsed.message,
			description: describeApiError(parsed),
			httpCode,
			itemIndex,
		},
	);
}

/* ------------------------------------------------------------------ requests */

export async function frameraApiRequest(
	this: FrameraContext,
	method: IHttpRequestMethods,
	path: string,
	body?: IDataObject,
	qs?: IDataObject,
	headers: Record<string, string> = {},
	itemIndex?: number,
): Promise<IDataObject> {
	const credentials = await this.getCredentials('frameraApi');
	const baseUrl = String(credentials?.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
	const options: IHttpRequestOptions = {
		method,
		url: `${baseUrl}${path}`,
		json: true,
		headers: {
			Accept: 'application/json',
			'User-Agent': `n8n-nodes-framera/${PACKAGE_VERSION}`,
			...headers,
		},
	};
	if (body !== undefined) options.body = body;
	if (qs && Object.keys(qs).length) options.qs = qs;
	try {
		return (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'frameraApi',
			options,
		)) as IDataObject;
	} catch (error) {
		throw toNodeApiError(this.getNode(), error, itemIndex);
	}
}

/* ------------------------------------------------------------------ polling */

export interface WaitSettings {
	/** Seconds between polls (at least 1). */
	intervalSeconds: number;
	/** Give up after this many seconds. */
	timeoutSeconds: number;
	/** Tests pass their own; the node uses n8n's `sleep`. */
	sleepFn?: (ms: number) => Promise<void>;
	now?: () => number;
	/** Consecutive transient poll failures (429, 5xx, no answer) tolerated before giving up. */
	maxPollErrors?: number;
}

const isTransient = (error: unknown): boolean => {
	const status = parseApiError(error)?.status;
	return status === undefined || status === 429 || status >= 500;
};

/**
 * Polls GET /v1/jobs/:id until the job has succeeded, failed or been cancelled, and returns it.
 * Throws a NodeOperationError when the timeout passes first (the job keeps running).
 */
export async function waitForJob(
	this: IExecuteFunctions,
	job: FrameraJob,
	settings: WaitSettings,
	itemIndex?: number,
): Promise<FrameraJob> {
	const sleepFn = settings.sleepFn ?? sleep;
	const now = settings.now ?? Date.now;
	const intervalMs = Math.max(1, settings.intervalSeconds) * 1000;
	const deadline = now() + Math.max(0, settings.timeoutSeconds) * 1000;
	const maxPollErrors = settings.maxPollErrors ?? 3;
	const signal = this.getExecutionCancelSignal?.();

	let current = job;
	let pollErrors = 0;
	while (!TERMINAL_STATUSES.includes(String(current.status))) {
		if (now() + intervalMs > deadline) {
			throw new NodeOperationError(
				this.getNode(),
				`Framera job ${job.id} is still ${current.status} after ${Math.round(settings.timeoutSeconds / 60)} minutes`,
				{
					description:
						'The job keeps running. Fetch it later with Job > Get and this id, or raise "Timeout (Minutes)".',
					itemIndex,
				},
			);
		}
		if (signal?.aborted) {
			throw new NodeOperationError(this.getNode(), 'The execution was cancelled while waiting', {
				itemIndex,
			});
		}
		await sleepFn(intervalMs);
		try {
			current = (await frameraApiRequest.call(
				this,
				'GET',
				`/v1/jobs/${encodeURIComponent(job.id)}`,
				undefined,
				undefined,
				{},
				itemIndex,
			)) as FrameraJob;
			pollErrors = 0;
		} catch (error) {
			pollErrors += 1;
			if (!isTransient(error) || pollErrors > maxPollErrors) throw error;
		}
	}
	return current;
}

/** Throws when a finished job did not succeed, with the job's own error. */
export function assertJobSucceeded(node: INode, job: FrameraJob, itemIndex?: number): void {
	if (job.status === 'succeeded') return;
	const jobError = asRecord(job.error);
	const reason =
		typeof jobError?.message === 'string' ? jobError.message : `the job was ${job.status}`;
	throw new NodeOperationError(node, `Framera job ${job.id} ${job.status}: ${reason}`, {
		description: jobError?.code ? `Code: ${String(jobError.code)}` : undefined,
		itemIndex,
	});
}
