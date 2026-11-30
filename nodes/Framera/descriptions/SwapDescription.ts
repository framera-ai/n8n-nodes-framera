import type { INodeProperties } from 'n8n-workflow';

import { FILE_HINT, createBehaviourFields } from './shared';

export const swapOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['swap'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Put the person in a photo into a video clip',
				action: 'Create a swap',
			},
		],
		default: 'create',
	},
];

const show = { resource: ['swap'], operation: ['create'] };

export const swapFields: INodeProperties[] = [
	{
		displayName: 'Video',
		name: 'video',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show },
		description: `A clip of 3 to 14 seconds (MP4 or MOV). ${FILE_HINT}.`,
	},
	{
		displayName: 'Photo',
		name: 'image',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show },
		description: `The person to put in. ${FILE_HINT}.`,
	},
	...createBehaviourFields('swap', ['create']),
];
