import { describe, expect, it } from 'vitest';

import {
	buildJobListQuery,
	buildQuoteBody,
	buildRequest,
	compact,
	idempotencyHeaders,
	keyValues,
	splitList,
} from '../nodes/Framera/builders';
import { getter } from './helpers';

describe('helpers', () => {
	it('splitList takes commas, new lines and arrays', () => {
		expect(splitList('https://a.test/1.jpg, https://a.test/2.jpg\nupload_3')).toEqual([
			'https://a.test/1.jpg',
			'https://a.test/2.jpg',
			'upload_3',
		]);
		expect(splitList(['https://a.test/1.jpg', ' ', { src: 'https://a.test/2.jpg' }])).toEqual([
			'https://a.test/1.jpg',
			'https://a.test/2.jpg',
		]);
		expect(splitList('')).toEqual([]);
		expect(splitList(undefined)).toEqual([]);
	});

	it('compact drops empty values and trims text', () => {
		expect(compact({ a: ' x ', b: '', c: undefined, d: [], e: {}, f: false, g: 0 })).toEqual({
			a: 'x',
			f: false,
			g: 0,
		});
	});

	it('keyValues turns a fixedCollection into a record', () => {
		expect(
			keyValues({
				values: [
					{ key: 'orderId', value: '42' },
					{ key: '', value: 'x' },
				],
			}),
		).toEqual({
			orderId: '42',
		});
		expect(keyValues({})).toBeUndefined();
	});

	it('idempotencyHeaders sends the key only when set', () => {
		expect(idempotencyHeaders(getter({ options: { idempotencyKey: ' run-1 ' } }))).toEqual({
			'Idempotency-Key': 'run-1',
		});
		expect(idempotencyHeaders(getter({ options: {} }))).toEqual({});
		expect(idempotencyHeaders(getter({}))).toEqual({});
	});
});

describe('film', () => {
	it('text to video with references, webhook and metadata', () => {
		const request = buildRequest(
			'film',
			'createFromText',
			getter({
				prompt: ' A lighthouse keeper watches a storm ',
				durationSeconds: 15,
				additionalFields: {
					resolution: '1080p',
					aspectRatio: '9:16',
					sound: false,
					referenceImages: {
						image: [
							{ url: 'https://a.test/maya.jpg', kind: 'person', name: 'Maya' },
							{ url: '', kind: 'object' },
						],
					},
					referenceClips: { clip: [{ url: 'upload_clip' }] },
					referenceVoices: {
						voice: [{ url: 'https://a.test/v.mp3', name: 'Maya' }, { url: 'upload_v2' }],
					},
				},
				options: {
					webhookUrl: 'https://hooks.test/framera',
					metadata: { values: [{ key: 'post', value: '7' }] },
				},
			}),
		);
		expect(request).toEqual({
			method: 'POST',
			path: '/v1/videos',
			isCreate: true,
			body: {
				prompt: 'A lighthouse keeper watches a storm',
				durationSeconds: 15,
				resolution: '1080p',
				aspectRatio: '9:16',
				sound: false,
				references: {
					images: [{ image: 'https://a.test/maya.jpg', kind: 'person', name: 'Maya' }],
					clips: ['upload_clip'],
					voices: [{ audio: 'https://a.test/v.mp3', name: 'Maya' }, 'upload_v2'],
				},
				webhookUrl: 'https://hooks.test/framera',
				metadata: { post: '7' },
			},
		});
	});

	it('image to video sends image and endImage, never references', () => {
		const request = buildRequest(
			'film',
			'createFromImage',
			getter({
				prompt: 'She turns and smiles',
				durationSeconds: '10',
				image: 'https://a.test/first.jpg',
				additionalFields: { endImage: 'upload_last' },
			}),
		);
		expect(request.body).toEqual({
			prompt: 'She turns and smiles',
			durationSeconds: 10,
			image: 'https://a.test/first.jpg',
			endImage: 'upload_last',
		});
	});

	it('text to video leaves defaults to the API', () => {
		const request = buildRequest(
			'film',
			'createFromText',
			getter({ prompt: 'x', durationSeconds: 5 }),
		);
		expect(request.body).toEqual({ prompt: 'x', durationSeconds: 5 });
	});
});

describe('avatar, UGC, image', () => {
	it('avatar from a script sends voice, not audio', () => {
		const request = buildRequest(
			'avatar',
			'create',
			getter({
				image: 'https://a.test/face.jpg',
				speechSource: 'script',
				script: 'Hello there',
				audio: 'https://a.test/ignored.mp3',
				additionalFields: {
					voice: 'English_expressive_narrator',
					resolution: '1080p',
					music: true,
				},
			}),
		);
		expect(request).toMatchObject({ method: 'POST', path: '/v1/avatars', isCreate: true });
		expect(request.body).toEqual({
			image: 'https://a.test/face.jpg',
			script: 'Hello there',
			voice: 'English_expressive_narrator',
			resolution: '1080p',
			music: true,
		});
	});

	it('avatar from a recording sends audio only', () => {
		const request = buildRequest(
			'avatar',
			'create',
			getter({
				image: 'upload_face',
				speechSource: 'audio',
				audio: 'upload_voice',
				additionalFields: { voice: 'ignored' },
			}),
		);
		expect(request.body).toEqual({ image: 'upload_face', audio: 'upload_voice' });
	});

	it('UGC nests the product and splits its images', () => {
		const request = buildRequest(
			'ugcAd',
			'create',
			getter({
				productName: 'Trail Runner 2',
				productImages: 'https://shop.test/1.jpg,https://shop.test/2.jpg',
				additionalFields: {
					productDescription: 'Light trail shoe',
					brief: 'Comfort on long runs',
					avatar: 'https://a.test/host.jpg',
					durationSeconds: 30,
					aspectRatio: '9:16',
				},
			}),
		);
		expect(request).toMatchObject({ method: 'POST', path: '/v1/ugc' });
		expect(request.body).toEqual({
			product: {
				name: 'Trail Runner 2',
				description: 'Light trail shoe',
				images: ['https://shop.test/1.jpg', 'https://shop.test/2.jpg'],
			},
			brief: 'Comfort on long runs',
			avatar: 'https://a.test/host.jpg',
			durationSeconds: 30,
			aspectRatio: '9:16',
		});
	});

	it('image create', () => {
		const request = buildRequest(
			'image',
			'create',
			getter({
				model: 'nano-banana-pro',
				prompt: 'A red sneaker on white',
				additionalFields: { size: '2k', count: 2, references: 'upload_a\nupload_b' },
			}),
		);
		expect(request).toEqual({
			method: 'POST',
			path: '/v1/images',
			isCreate: true,
			body: {
				model: 'nano-banana-pro',
				prompt: 'A red sneaker on white',
				size: '2k',
				count: 2,
				references: ['upload_a', 'upload_b'],
			},
		});
	});
});

describe('tools, audio, swap', () => {
	it('tool paths and bodies', () => {
		expect(
			buildRequest(
				'tool',
				'upscale',
				getter({ image: 'upload_x', additionalFields: { factor: 4 } }),
			),
		).toEqual({
			method: 'POST',
			path: '/v1/tools/upscale',
			isCreate: true,
			body: { image: 'upload_x', factor: 4 },
		});
		expect(buildRequest('tool', 'removeBackground', getter({ image: 'upload_x' }))).toEqual({
			method: 'POST',
			path: '/v1/tools/remove-background',
			isCreate: true,
			body: { image: 'upload_x' },
		});
		expect(
			buildRequest(
				'tool',
				'inpaint',
				getter({
					image: 'upload_x',
					mask: 'upload_m',
					prompt: 'a cat',
					additionalFields: { count: 2 },
				}),
			).body,
		).toEqual({ image: 'upload_x', mask: 'upload_m', prompt: 'a cat', count: 2 });
	});

	it('audio paths and bodies', () => {
		expect(
			buildRequest(
				'audio',
				'speech',
				getter({ text: 'Hi', additionalFields: { voice: 'v1', emotion: 'happy', speed: 1.2 } }),
			),
		).toEqual({
			method: 'POST',
			path: '/v1/audio/speech',
			isCreate: true,
			body: { text: 'Hi', voice: 'v1', emotion: 'happy', speed: 1.2 },
		});
		expect(
			buildRequest('audio', 'voiceChange', getter({ audio: 'upload_a', voice: 'deep' })),
		).toEqual({
			method: 'POST',
			path: '/v1/audio/voice-change',
			isCreate: true,
			body: { audio: 'upload_a', voice: 'deep' },
		});
		expect(
			buildRequest(
				'audio',
				'translate',
				getter({
					sourceType: 'video',
					sourceFile: 'https://a.test/talk.mp4',
					targetLanguage: 'es',
				}),
			),
		).toEqual({
			method: 'POST',
			path: '/v1/audio/translate',
			isCreate: true,
			body: { video: 'https://a.test/talk.mp4', targetLanguage: 'es' },
		});
		expect(
			buildRequest(
				'audio',
				'translate',
				getter({ sourceType: 'audio', sourceFile: 'upload_a', targetLanguage: 'fr' }),
			).body,
		).toEqual({ audio: 'upload_a', targetLanguage: 'fr' });
	});

	it('swap', () => {
		expect(
			buildRequest('swap', 'create', getter({ video: 'upload_v', image: 'upload_i' })),
		).toEqual({
			method: 'POST',
			path: '/v1/swap',
			isCreate: true,
			body: { video: 'upload_v', image: 'upload_i' },
		});
	});
});

describe('jobs and account', () => {
	it('job get and cancel escape the id', () => {
		expect(buildRequest('job', 'get', getter({ jobId: ' a/b ' }))).toEqual({
			method: 'GET',
			path: '/v1/jobs/a%2Fb',
			isCreate: false,
		});
		expect(buildRequest('job', 'cancel', getter({ jobId: 'j1' }))).toEqual({
			method: 'POST',
			path: '/v1/jobs/j1/cancel',
			isCreate: false,
		});
	});

	it('job list query uses the API names', () => {
		expect(
			buildJobListQuery(getter({ filters: { status: 'succeeded', type: 'video' } }), 50, 'j9'),
		).toEqual({
			limit: 50,
			starting_after: 'j9',
			type: 'video',
			status: 'succeeded',
		});
		expect(buildJobListQuery(getter({}), 20)).toEqual({ limit: 20 });
	});

	it('balance and models', () => {
		expect(buildRequest('account', 'getBalance', getter({}))).toEqual({
			method: 'GET',
			path: '/v1/balance',
			isCreate: false,
		});
		expect(buildRequest('account', 'listModels', getter({}))).toEqual({
			method: 'GET',
			path: '/v1/models',
			isCreate: false,
		});
	});

	it('quotes always nest the body', () => {
		expect(
			buildQuoteBody(
				getter({ quoteProduct: 'video', quoteBody: '{"prompt":"x","durationSeconds":10}' }),
			),
		).toEqual({ product: 'video', body: { prompt: 'x', durationSeconds: 10 } });
		expect(
			buildQuoteBody(
				getter({
					quoteProduct: 'ugc',
					quoteBody: { product: { name: 'Shoe', images: ['upload_a'] } },
				}),
			),
		).toEqual({ product: 'ugc', body: { product: { name: 'Shoe', images: ['upload_a'] } } });
		expect(
			buildQuoteBody(
				getter({
					quoteProduct: 'tool',
					quoteToolOperation: 'remove-background',
					quoteBody: '{"image":"upload_a"}',
				}),
			),
		).toEqual({ product: 'tool', operation: 'remove-background', body: { image: 'upload_a' } });
		expect(
			buildQuoteBody(
				getter({
					quoteProduct: 'audio',
					quoteAudioOperation: 'speech',
					quoteBody: '{"text":"hi"}',
				}),
			),
		).toEqual({ product: 'audio', operation: 'speech', body: { text: 'hi' } });
	});

	it('quotes refuse bad JSON', () => {
		expect(() => buildQuoteBody(getter({ quoteProduct: 'video', quoteBody: '{nope' }))).toThrow(
			/valid JSON/,
		);
		expect(() => buildQuoteBody(getter({ quoteProduct: 'video', quoteBody: '[1]' }))).toThrow(
			/JSON object/,
		);
	});

	it('unknown operations throw', () => {
		expect(() => buildRequest('tool', 'sharpen', getter({}))).toThrow(/not known/);
		expect(() => buildRequest('nope', 'create', getter({}))).toThrow(/not known/);
	});
});
