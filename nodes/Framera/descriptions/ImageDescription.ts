import type { INodeProperties } from 'n8n-workflow';

import { createBehaviourFields, imageAspectRatioOptions } from './shared';

export const imageOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['image'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Make one to four images from a prompt',
				action: 'Create an image',
			},
		],
		default: 'create',
	},
];

const show = { resource: ['image'], operation: ['create'] };

export const imageFields: INodeProperties[] = [
	{
		displayName: 'Model Name or ID',
		name: 'model',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getImageModels' },
		required: true,
		default: '',
		displayOptions: { show },
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	{
		displayName: 'Prompt',
		name: 'prompt',
		type: 'string',
		required: true,
		default: '',
		typeOptions: { rows: 4 },
		displayOptions: { show },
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
				options: imageAspectRatioOptions,
				default: '1:1',
			},
			{
				displayName: 'Count',
				name: 'count',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 4 },
				default: 1,
				description: 'How many images to make',
			},
			{
				displayName: 'References',
				name: 'references',
				type: 'string',
				default: '',
				typeOptions: { rows: 2 },
				description:
					'Up to 8 pictures to follow (style, product, person), separated by commas or new lines. Each is a public https URL or an upload ID.',
			},
			{
				displayName: 'Size',
				name: 'size',
				type: 'options',
				options: [
					{ name: '1K', value: '1k' },
					{ name: '2K', value: '2k' },
					{ name: '4K', value: '4k' },
				],
				default: '1k',
			},
		],
	},
	...createBehaviourFields('image', ['create']),
];
