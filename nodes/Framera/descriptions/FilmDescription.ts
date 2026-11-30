import type { INodeProperties } from 'n8n-workflow';

import { FILE_HINT, aspectRatioOptions, createBehaviourFields } from './shared';

const OPERATIONS = ['createFromText', 'createFromImage'];

export const filmOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['film'] } },
		options: [
			{
				name: 'Create From Image',
				value: 'createFromImage',
				description: 'Make a film that starts on a picture (image to video)',
				action: 'Create a film from an image',
			},
			{
				name: 'Create From Text',
				value: 'createFromText',
				description: 'Make a film from a written prompt (text to video)',
				action: 'Create a film from text',
			},
		],
		default: 'createFromText',
	},
];

export const filmFields: INodeProperties[] = [
	{
		displayName: 'Prompt',
		name: 'prompt',
		type: 'string',
		required: true,
		default: '',
		typeOptions: { rows: 4 },
		displayOptions: { show: { resource: ['film'], operation: OPERATIONS } },
		description: 'What happens in the film: subject, setting, action, mood and dialogue',
	},
	{
		displayName: 'Duration (Seconds)',
		name: 'durationSeconds',
		type: 'number',
		required: true,
		default: 10,
		typeOptions: { minValue: 5, maxValue: 60, numberStepSize: 5 },
		displayOptions: { show: { resource: ['film'], operation: OPERATIONS } },
		description: 'Length of the film: 5 to 60 seconds in steps of 5',
	},
	{
		displayName: 'Opening Image',
		name: 'image',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['film'], operation: ['createFromImage'] } },
		description: `The first frame of the film. ${FILE_HINT}.`,
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['film'], operation: ['createFromText'] } },
		options: [
			{
				displayName: 'Aspect Ratio',
				name: 'aspectRatio',
				type: 'options',
				options: aspectRatioOptions,
				default: '16:9',
			},
			{
				displayName: 'Reference Clips',
				name: 'referenceClips',
				type: 'fixedCollection',
				typeOptions: { multipleValues: true },
				placeholder: 'Add Clip',
				default: {},
				description: 'Up to 3 video clips the film should follow',
				options: [
					{
						displayName: 'Clip',
						name: 'clip',
						values: [
							{
								displayName: 'Clip',
								name: 'url',
								type: 'string',
								default: '',
								description: FILE_HINT,
							},
						],
					},
				],
			},
			{
				displayName: 'Reference Images',
				name: 'referenceImages',
				type: 'fixedCollection',
				typeOptions: { multipleValues: true },
				placeholder: 'Add Image',
				default: {},
				description: 'Up to 4 pictures of people, objects or places to keep in the film',
				options: [
					{
						displayName: 'Image',
						name: 'image',
						values: [
							{
								displayName: 'Image',
								name: 'url',
								type: 'string',
								default: '',
								description: FILE_HINT,
							},
							{
								displayName: 'Kind',
								name: 'kind',
								type: 'options',
								options: [
									{ name: 'Object', value: 'object' },
									{ name: 'Person', value: 'person' },
									{ name: 'Place', value: 'place' },
								],
								default: 'object',
							},
							{
								displayName: 'Name',
								name: 'name',
								type: 'string',
								default: '',
								description: 'How the prompt refers to it, e.g. Maya',
							},
						],
					},
				],
			},
			{
				displayName: 'Reference Voices',
				name: 'referenceVoices',
				type: 'fixedCollection',
				typeOptions: { multipleValues: true },
				placeholder: 'Add Voice',
				default: {},
				description: 'Up to 3 voice recordings for the characters to speak with',
				options: [
					{
						displayName: 'Voice',
						name: 'voice',
						values: [
							{
								displayName: 'Recording',
								name: 'url',
								type: 'string',
								default: '',
								description: FILE_HINT,
							},
							{
								displayName: 'Name',
								name: 'name',
								type: 'string',
								default: '',
								description: 'Whose voice it is, as the prompt names them',
							},
						],
					},
				],
			},
			{
				displayName: 'Resolution',
				name: 'resolution',
				type: 'options',
				options: [
					{ name: '1080p', value: '1080p' },
					{ name: '480p', value: '480p' },
					{ name: '720p', value: '720p' },
				],
				default: '720p',
			},
			{
				displayName: 'Sound',
				name: 'sound',
				type: 'boolean',
				default: true,
				description: 'Whether the film has dialogue, sound effects and music',
			},
		],
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['film'], operation: ['createFromImage'] } },
		options: [
			{
				displayName: 'Aspect Ratio',
				name: 'aspectRatio',
				type: 'options',
				options: aspectRatioOptions,
				default: '16:9',
			},
			{
				displayName: 'Closing Image',
				name: 'endImage',
				type: 'string',
				default: '',
				description: `The last frame (films up to 15 seconds). ${FILE_HINT}.`,
			},
			{
				displayName: 'Resolution',
				name: 'resolution',
				type: 'options',
				options: [
					{ name: '1080p', value: '1080p' },
					{ name: '480p', value: '480p' },
					{ name: '720p', value: '720p' },
				],
				default: '720p',
			},
			{
				displayName: 'Sound',
				name: 'sound',
				type: 'boolean',
				default: true,
				description: 'Whether the film has dialogue, sound effects and music',
			},
		],
	},
	...createBehaviourFields('film', OPERATIONS),
];
