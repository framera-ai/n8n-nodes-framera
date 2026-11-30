import type { IDataObject, IExecuteFunctions, INode } from 'n8n-workflow';
import { vi } from 'vitest';

export const node: INode = {
	id: 'node-1',
	name: 'Framera',
	type: '@framera/n8n-nodes-framera.framera',
	typeVersion: 1,
	position: [0, 0],
	parameters: {},
};

/** Reads `a.b.c` paths the way n8n's getNodeParameter does for collections. */
function lookup(params: IDataObject, name: string): unknown {
	let value: unknown = params;
	for (const part of name.split('.')) {
		if (value === undefined || value === null || typeof value !== 'object') return undefined;
		value = (value as IDataObject)[part];
	}
	return value;
}

export function getter(params: IDataObject) {
	return (name: string, fallback?: unknown) => {
		const value = lookup(params, name);
		if (value !== undefined) return value;
		if (fallback !== undefined) return fallback;
		throw new Error(`Missing parameter ${name}`);
	};
}

export interface FakeContextOptions {
	/** One parameter set per input item (or one for all). */
	params: IDataObject | IDataObject[];
	items?: number;
	responses?: Array<unknown | ((options: IDataObject) => unknown)>;
	continueOnFail?: boolean;
	credentials?: IDataObject;
}

/** A minimal IExecuteFunctions with a mocked httpRequestWithAuthentication (no network). */
export function fakeContext(options: FakeContextOptions) {
	const queue = [...(options.responses ?? [])];
	const http = vi.fn(async (_credential: string, request: IDataObject) => {
		if (!queue.length)
			throw new Error(`Unexpected request ${String(request.method)} ${String(request.url)}`);
		const next = queue.shift();
		const value =
			typeof next === 'function' ? (next as (o: IDataObject) => unknown)(request) : next;
		if (value instanceof Error) throw value;
		return value;
	});
	const paramSets = Array.isArray(options.params) ? options.params : [options.params];
	const count = options.items ?? paramSets.length;
	const ctx = {
		getInputData: () => Array.from({ length: count }, () => ({ json: {} })),
		getNodeParameter: (name: string, itemIndex: number, fallback?: unknown) =>
			getter(paramSets[Math.min(itemIndex, paramSets.length - 1)])(name, fallback),
		getNode: () => node,
		getCredentials: vi.fn(
			async () =>
				options.credentials ?? { apiKey: 'fr_live_test', baseUrl: 'https://api.framera.ai' },
		),
		continueOnFail: () => options.continueOnFail ?? false,
		getExecutionCancelSignal: () => undefined,
		helpers: { httpRequestWithAuthentication: http },
	};
	return { ctx: ctx as unknown as IExecuteFunctions, http };
}

export const queuedJob = (id = 'job-1', extra: IDataObject = {}): IDataObject => ({
	id,
	object: 'job',
	status: 'queued',
	outputs: [],
	error: null,
	...extra,
});

export const succeededJob = (id = 'job-1', extra: IDataObject = {}): IDataObject => ({
	id,
	object: 'job',
	status: 'succeeded',
	outputs: [
		{ type: 'video', url: `https://files.framera.ai/${id}.mp4`, expiresAt: '2026-12-01T00:00:00Z' },
	],
	error: null,
	...extra,
});
