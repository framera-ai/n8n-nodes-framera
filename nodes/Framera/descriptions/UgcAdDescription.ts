import type { INodeProperties } from 'n8n-workflow';

import {
	FILE_HINT,
	aspectRatioOptions,
	avatarResolutionOptions,
	createBehaviourFields,
} from './shared';

export const ugcAdOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['ugcAd'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description:
					'Make a UGC-style product ad: Framera writes the script and a presenter reads it',
				action: 'Create a UGC ad',
			},
		],
		default: 'create',
	},
];

const show = { resource: ['ugcAd'], operation: ['create'] };

export const ugcAdFields: INodeProperties[] = [
	{
		displayName: 'Product Name',
		name: 'productName',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show },
	},
	{
		displayName: 'Product Images',
		name: 'productImages',
		type: 'string',
		required: true,
		default: '',
		typeOptions: { rows: 2 },
		displayOptions: { show },
		description:
			'One to four product pictures, separated by commas or new lines (or an array from an expression). Each is a public https URL or an upload ID.',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show },
		options: [
			{
				displayName: 'Aspect Ratio',
				name: 'aspectRatio',
				type: 'options',
				options: aspectRatioOptions,
				default: '9:16',
			},
			{
				displayName: 'Brief',
				name: 'brief',
				type: 'string',
				default: '',
				typeOptions: { rows: 3 },
				description: 'What the ad should get across',
			},
			{
				displayName: 'Duration (Seconds)',
				name: 'durationSeconds',
				type: 'options',
				options: [
					{ name: '15', value: 15 },
					{ name: '30', value: 30 },
				],
				default: 15,
			},
			{
				displayName: 'Presenter Photo',
				name: 'avatar',
				type: 'string',
				default: '',
				description: `The person who presents the product; without one the ad is a video of the first product image. ${FILE_HINT}.`,
			},
			{
				displayName: 'Product Description',
				name: 'productDescription',
				type: 'string',
				default: '',
				typeOptions: { rows: 3 },
			},
			{
				displayName: 'Resolution',
				name: 'resolution',
				type: 'options',
				options: avatarResolutionOptions,
				default: '720p',
			},
			{
				displayName: 'Script',
				name: 'script',
				type: 'string',
				default: '',
				typeOptions: { rows: 4 },
				description: 'Your own script. Leave empty and Framera writes one.',
			},
			{
				displayName: 'Voice Name or ID',
				name: 'voice',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getSpeechVoices' },
				default: '',
				description:
					'Voice of the presenter. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
		],
	},
	...createBehaviourFields('ugcAd', ['create']),
];
