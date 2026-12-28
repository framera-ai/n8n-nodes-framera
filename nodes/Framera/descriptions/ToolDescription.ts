import type { INodeProperties } from 'n8n-workflow';

import { FILE_HINT, createBehaviourFields } from './shared';

const OPERATIONS = ['removeBackground', 'upscale'];

export const toolOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['tool'] } },
		options: [
			{
				name: 'Remove Background',
				value: 'removeBackground',
				description: 'Cut the subject out of a picture',
				action: 'Remove the background of an image',
			},
			{
				name: 'Upscale',
				value: 'upscale',
				description: 'Make a picture two or four times larger',
				action: 'Upscale an image',
			},
		],
		default: 'upscale',
	},
];

export const toolFields: INodeProperties[] = [
	{
		displayName: 'Image',
		name: 'image',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['tool'], operation: OPERATIONS } },
		description: `The picture (JPEG, PNG or WebP). ${FILE_HINT}.`,
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['tool'], operation: ['upscale'] } },
		options: [
			{
				displayName: 'Factor',
				name: 'factor',
				type: 'options',
				options: [
					{ name: '2x', value: 2 },
					{ name: '4x', value: 4 },
				],
				default: 2,
			},
		],
	},
	...createBehaviourFields('tool', OPERATIONS),
];
