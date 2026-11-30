/**
 * Turns the node's parameters into Framera API requests. Pure: every function takes a parameter
 * getter instead of the n8n context, so the request shapes can be tested without n8n.
 *
 * Field names follow the API's create bodies (ai-video-api src/developer/products.ts SCHEMAS)
 * and the typed SDK (@framera/sdk).
 */

import type { IDataObject, IHttpRequestMethods } from 'n8n-workflow';

/** Reads one node parameter; `fallback` is returned when the parameter is not set. */
export type ParamGetter = (name: string, fallback?: unknown) => unknown;

export interface FrameraRequest {
	method: IHttpRequestMethods;
	/** Path under the base URL, e.g. `/v1/videos`. */
	path: string;
	body?: IDataObject;
	qs?: IDataObject;
	/** Creates return a job and can wait for it and take an Idempotency-Key. */
	isCreate: boolean;
}

/** The job statuses after which a job never changes again. */
export const TERMINAL_STATUSES = ['succeeded', 'failed', 'cancelled'];

/* ------------------------------------------------------------------ small helpers */

const isSet = (value: unknown): boolean =>
	value !== undefined && value !== null && !(typeof value === 'string' && value.trim() === '');

/** Copies the set values only, so the API applies its own defaults to the rest. */
export function compact(source: Record<string, unknown>): IDataObject {
	const out: IDataObject = {};
	for (const [key, value] of Object.entries(source)) {
		if (!isSet(value)) continue;
		if (Array.isArray(value) && value.length === 0) continue;
		if (
			value &&
			typeof value === 'object' &&
			!Array.isArray(value) &&
			Object.keys(value as IDataObject).length === 0
		) {
			continue;
		}
		out[key] = (typeof value === 'string' ? value.trim() : value) as IDataObject[string];
	}
	return out;
}

/**
 * A list of files: an array (from an expression), or text with one URL or upload id per line or
 * separated by commas.
 */
export function splitList(value: unknown): string[] {
	if (value === undefined || value === null) return [];
	const items = Array.isArray(value) ? value : String(value).split(/[\n,]/);
	return items
		.map((item) => {
			if (item && typeof item === 'object') {
				const record = item as IDataObject;
				return String(record.url ?? record.src ?? '');
			}
			return String(item ?? '');
		})
		.map((item) => item.trim())
		.filter((item) => item.length > 0);
}

/** `{ values: [{ key, value }] }` from a fixedCollection into `{ key: value }`. */
export function keyValues(collection: unknown): Record<string, string> | undefined {
	const rows = ((collection as IDataObject | undefined)?.values ?? []) as IDataObject[];
	const out: Record<string, string> = {};
	for (const row of rows) {
		const key = String(row.key ?? '').trim();
		if (key) out[key] = String(row.value ?? '');
	}
	return Object.keys(out).length ? out : undefined;
}

const asNumber = (value: unknown): number | undefined => {
	if (!isSet(value)) return undefined;
	const n = Number(value);
	return Number.isFinite(n) ? n : undefined;
};

const asText = (value: unknown): string | undefined =>
	isSet(value) ? String(value).trim() : undefined;

/** The node's create options that go into the body: webhook URL and metadata. */
export function commonCreateFields(get: ParamGetter): IDataObject {
	const options = (get('options', {}) ?? {}) as IDataObject;
	return compact({
		webhookUrl: asText(options.webhookUrl),
		metadata: keyValues(options.metadata),
	});
}

/** The Idempotency-Key header, when one is set. */
export function idempotencyHeaders(get: ParamGetter): Record<string, string> {
	const options = (get('options', {}) ?? {}) as IDataObject;
	const key = asText(options.idempotencyKey);
	return key ? { 'Idempotency-Key': key } : {};
}

/* ------------------------------------------------------------------ products */

function filmReferences(fields: IDataObject): IDataObject | undefined {
	const images = (
		((fields.referenceImages as IDataObject | undefined)?.image ?? []) as IDataObject[]
	)
		.filter((r) => isSet(r.url))
		.map((r) => compact({ image: asText(r.url), kind: asText(r.kind), name: asText(r.name) }));
	const clips = (((fields.referenceClips as IDataObject | undefined)?.clip ?? []) as IDataObject[])
		.map((r) => asText(r.url))
		.filter((url): url is string => Boolean(url));
	const voices = (
		((fields.referenceVoices as IDataObject | undefined)?.voice ?? []) as IDataObject[]
	)
		.filter((r) => isSet(r.url))
		.map((r) => {
			const name = asText(r.name);
			return name ? { audio: asText(r.url) as string, name } : (asText(r.url) as string);
		});
	const references = compact({ images, clips, voices });
	return Object.keys(references).length ? references : undefined;
}

export function buildFilmBody(get: ParamGetter, fromImage: boolean): IDataObject {
	const fields = (get('additionalFields', {}) ?? {}) as IDataObject;
	return compact({
		prompt: get('prompt'),
		durationSeconds: asNumber(get('durationSeconds')),
		image: fromImage ? asText(get('image')) : undefined,
		endImage: fromImage ? asText(fields.endImage) : undefined,
		resolution: asText(fields.resolution),
		aspectRatio: asText(fields.aspectRatio),
		sound: typeof fields.sound === 'boolean' ? fields.sound : undefined,
		references: fromImage ? undefined : filmReferences(fields),
		...commonCreateFields(get),
	});
}

export function buildAvatarBody(get: ParamGetter): IDataObject {
	const fields = (get('additionalFields', {}) ?? {}) as IDataObject;
	const speechSource = get('speechSource', 'script');
	return compact({
		image: get('image'),
		script: speechSource === 'script' ? get('script') : undefined,
		voice: speechSource === 'script' ? asText(fields.voice) : undefined,
		audio: speechSource === 'audio' ? get('audio') : undefined,
		language: asText(fields.language),
		resolution: asText(fields.resolution),
		music: typeof fields.music === 'boolean' ? fields.music : undefined,
		aspectRatio: asText(fields.aspectRatio),
		...commonCreateFields(get),
	});
}

export function buildUgcBody(get: ParamGetter): IDataObject {
	const fields = (get('additionalFields', {}) ?? {}) as IDataObject;
	return compact({
		product: compact({
			name: get('productName'),
			description: asText(fields.productDescription),
			images: splitList(get('productImages')),
		}),
		brief: asText(fields.brief),
		script: asText(fields.script),
		avatar: asText(fields.avatar),
		voice: asText(fields.voice),
		durationSeconds: asNumber(fields.durationSeconds),
		resolution: asText(fields.resolution),
		aspectRatio: asText(fields.aspectRatio),
		...commonCreateFields(get),
	});
}

export function buildImageBody(get: ParamGetter): IDataObject {
	const fields = (get('additionalFields', {}) ?? {}) as IDataObject;
	return compact({
		model: get('model'),
		prompt: get('prompt'),
		size: asText(fields.size),
		aspectRatio: asText(fields.aspectRatio),
		count: asNumber(fields.count),
		references: splitList(fields.references),
		...commonCreateFields(get),
	});
}

/* ------------------------------------------------------------------ dispatch */

const TOOL_PATHS: Record<string, string> = {
	upscale: '/v1/tools/upscale',
	removeBackground: '/v1/tools/remove-background',
	inpaint: '/v1/tools/inpaint',
};

const AUDIO_PATHS: Record<string, string> = {
	speech: '/v1/audio/speech',
	voiceChange: '/v1/audio/voice-change',
	translate: '/v1/audio/translate',
};

function create(path: string, body: IDataObject): FrameraRequest {
	return { method: 'POST', path, body, isCreate: true };
}

function toolBody(get: ParamGetter, operation: string): IDataObject {
	const fields = (get('additionalFields', {}) ?? {}) as IDataObject;
	const base = { image: get('image'), ...commonCreateFields(get) };
	if (operation === 'upscale') return compact({ ...base, factor: asNumber(fields.factor) });
	if (operation === 'inpaint') {
		return compact({
			...base,
			mask: get('mask'),
			prompt: get('prompt'),
			count: asNumber(fields.count),
		});
	}
	return compact(base);
}

function audioBody(get: ParamGetter, operation: string): IDataObject {
	const fields = (get('additionalFields', {}) ?? {}) as IDataObject;
	if (operation === 'speech') {
		return compact({
			text: get('text'),
			voice: asText(fields.voice),
			language: asText(fields.language),
			emotion: asText(fields.emotion),
			speed: asNumber(fields.speed),
			...commonCreateFields(get),
		});
	}
	if (operation === 'voiceChange') {
		return compact({ audio: get('audio'), voice: get('voice'), ...commonCreateFields(get) });
	}
	const sourceType = get('sourceType', 'audio') === 'video' ? 'video' : 'audio';
	return compact({
		[sourceType]: get('sourceFile'),
		targetLanguage: get('targetLanguage'),
		voice: asText(fields.voice),
		...commonCreateFields(get),
	});
}

/** The quote body: `{ product, operation?, body }` (the create body nested, as the API wants for every product). */
export function buildQuoteBody(get: ParamGetter): IDataObject {
	const product = String(get('quoteProduct'));
	const raw = get('quoteBody', '{}');
	let body: unknown = raw;
	if (typeof raw === 'string') {
		try {
			body = raw.trim() ? JSON.parse(raw) : {};
		} catch {
			throw new Error('Request Body must be valid JSON');
		}
	}
	if (!body || typeof body !== 'object' || Array.isArray(body)) {
		throw new Error('Request Body must be a JSON object');
	}
	const operation =
		product === 'tool'
			? get('quoteToolOperation')
			: product === 'audio'
				? get('quoteAudioOperation')
				: undefined;
	return compact({ product, operation, body: body as IDataObject });
}

/** The query for GET /v1/jobs. */
export function buildJobListQuery(
	get: ParamGetter,
	limit: number,
	startingAfter?: string,
): IDataObject {
	const filters = (get('filters', {}) ?? {}) as IDataObject;
	return compact({
		limit,
		starting_after: startingAfter,
		type: asText(filters.type),
		status: asText(filters.status),
	});
}

/**
 * The request for one resource + operation. Job list paging is handled by the node, which calls
 * `buildJobListQuery` for each page.
 */
export function buildRequest(
	resource: string,
	operation: string,
	get: ParamGetter,
): FrameraRequest {
	switch (resource) {
		case 'film':
			return create('/v1/videos', buildFilmBody(get, operation === 'createFromImage'));
		case 'avatar':
			return create('/v1/avatars', buildAvatarBody(get));
		case 'ugcAd':
			return create('/v1/ugc', buildUgcBody(get));
		case 'image':
			return create('/v1/images', buildImageBody(get));
		case 'tool': {
			const path = TOOL_PATHS[operation];
			if (!path) break;
			return create(path, toolBody(get, operation));
		}
		case 'audio': {
			const path = AUDIO_PATHS[operation];
			if (!path) break;
			return create(path, audioBody(get, operation));
		}
		case 'swap':
			return create(
				'/v1/swap',
				compact({ video: get('video'), image: get('image'), ...commonCreateFields(get) }),
			);
		case 'job': {
			const id = encodeURIComponent(String(get('jobId')).trim());
			if (operation === 'get') return { method: 'GET', path: `/v1/jobs/${id}`, isCreate: false };
			if (operation === 'cancel')
				return { method: 'POST', path: `/v1/jobs/${id}/cancel`, isCreate: false };
			if (operation === 'list') return { method: 'GET', path: '/v1/jobs', isCreate: false };
			break;
		}
		case 'account':
			if (operation === 'getBalance')
				return { method: 'GET', path: '/v1/balance', isCreate: false };
			if (operation === 'listModels') return { method: 'GET', path: '/v1/models', isCreate: false };
			if (operation === 'getQuote') {
				return { method: 'POST', path: '/v1/quotes', body: buildQuoteBody(get), isCreate: false };
			}
			break;
	}
	throw new Error(`The operation "${operation}" is not known for "${resource}"`);
}
