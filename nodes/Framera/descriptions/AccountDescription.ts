import type { INodeProperties } from 'n8n-workflow';

export const accountOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['account'] } },
		options: [
			{
				name: 'Get Balance',
				value: 'getBalance',
				description: 'What you can spend now and what is held for running jobs',
				action: 'Get the balance',
			},
			{
				name: 'Get Quote',
				value: 'getQuote',
				description: 'The exact price of a request, without starting it',
				action: 'Get a quote',
			},
			{
				name: 'List Models',
				value: 'listModels',
				description: 'Every model with its settings, voices and pricing',
				action: 'List models',
			},
		],
		default: 'getBalance',
	},
];

const quoteShow = { resource: ['account'], operation: ['getQuote'] };

export const accountFields: INodeProperties[] = [
	{
		displayName: 'Product',
		name: 'quoteProduct',
		type: 'options',
		noDataExpression: true,
		options: [
			{ name: 'Audio', value: 'audio' },
			{ name: 'Avatar', value: 'avatar' },
			{ name: 'Film', value: 'video' },
			{ name: 'Image', value: 'image' },
			{ name: 'Swap', value: 'swap' },
			{ name: 'Tool', value: 'tool' },
			{ name: 'UGC Ad', value: 'ugc' },
		],
		default: 'video',
		displayOptions: { show: quoteShow },
	},
	{
		displayName: 'Tool',
		name: 'quoteToolOperation',
		type: 'options',
		options: [
			{ name: 'Inpaint', value: 'inpaint' },
			{ name: 'Remove Background', value: 'remove-background' },
			{ name: 'Upscale', value: 'upscale' },
		],
		default: 'upscale',
		displayOptions: { show: { ...quoteShow, quoteProduct: ['tool'] } },
	},
	{
		displayName: 'Audio Operation',
		name: 'quoteAudioOperation',
		type: 'options',
		options: [
			{ name: 'Speech', value: 'speech' },
			{ name: 'Translate', value: 'translate' },
			{ name: 'Voice Change', value: 'voice-change' },
		],
		default: 'speech',
		displayOptions: { show: { ...quoteShow, quoteProduct: ['audio'] } },
	},
	{
		displayName: 'Request Body (JSON)',
		name: 'quoteBody',
		type: 'json',
		required: true,
		default:
			'{\n  "prompt": "A lighthouse keeper watches a storm roll in",\n  "durationSeconds": 10,\n  "resolution": "720p"\n}',
		displayOptions: { show: quoteShow },
		description:
			'The body you would send to create it, e.g. prompt and durationSeconds for a film. See the API docs for each product.',
	},
];
