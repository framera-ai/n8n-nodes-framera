import type { INodeProperties } from 'n8n-workflow';

import {
	FILE_HINT,
	aspectRatioOptions,
	avatarResolutionOptions,
	createBehaviourFields,
} from './shared';

export const avatarOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['avatar'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Make a talking video from a photo and a script or a recording',
				action: 'Create a talking avatar video',
			},
		],
		default: 'create',
	},
];

const show = { resource: ['avatar'], operation: ['create'] };

export const avatarFields: INodeProperties[] = [
	{
		displayName: 'Photo',
		name: 'image',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show },
		description: `The person who talks. ${FILE_HINT}.`,
	},
	{
		displayName: 'Speech From',
		name: 'speechSource',
		type: 'options',
		noDataExpression: true,
		options: [
			{
				name: 'Script',
				value: 'script',
				description: 'Text read out in a voice',
			},
			{
				name: 'Recording',
				value: 'audio',
				description: 'An audio file the person lip-syncs to',
			},
		],
		default: 'script',
		displayOptions: { show },
	},
	{
		displayName: 'Script',
		name: 'script',
		type: 'string',
		required: true,
		default: '',
		typeOptions: { rows: 4 },
		displayOptions: { show: { ...show, speechSource: ['script'] } },
		description: 'What the person says (up to 1,200 characters)',
	},
	{
		displayName: 'Recording',
		name: 'audio',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { ...show, speechSource: ['audio'] } },
		description: `The speech to lip-sync to (MP3, WAV, M4A or AAC). ${FILE_HINT}.`,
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
				description: 'Kept for your records; the video keeps the shape of the photo',
			},
			{
				displayName: 'Language',
				name: 'language',
				type: 'string',
				default: '',
				description: 'Language of the script, e.g. English',
			},
			{
				displayName: 'Music',
				name: 'music',
				type: 'boolean',
				default: false,
				description: 'Whether to add background music under the voice',
			},
			{
				displayName: 'Resolution',
				name: 'resolution',
				type: 'options',
				options: avatarResolutionOptions,
				default: '720p',
			},
			{
				displayName: 'Voice Name or ID',
				name: 'voice',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getAvatarVoices' },
				default: '',
				description:
					'Preset voice that reads the script; leave it empty and Framera picks one that fits the photo. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
		],
	},
	...createBehaviourFields('avatar', ['create']),
];
