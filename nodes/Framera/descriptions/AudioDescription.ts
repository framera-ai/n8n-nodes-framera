import type { INodeProperties } from 'n8n-workflow';

import { FILE_HINT, createBehaviourFields } from './shared';

const OPERATIONS = ['speech', 'translate', 'voiceChange'];

/** The API's translation languages (ai-video-api src/audio/translate.ts). */
const LANGUAGES: Array<[string, string]> = [
	['Arabic', 'ar'],
	['Cantonese', 'yue'],
	['Chinese', 'zh'],
	['Czech', 'cs'],
	['Dutch', 'nl'],
	['English', 'en'],
	['Finnish', 'fi'],
	['French', 'fr'],
	['German', 'de'],
	['Greek', 'el'],
	['Hindi', 'hi'],
	['Indonesian', 'id'],
	['Italian', 'it'],
	['Japanese', 'ja'],
	['Korean', 'ko'],
	['Polish', 'pl'],
	['Portuguese', 'pt'],
	['Romanian', 'ro'],
	['Russian', 'ru'],
	['Spanish', 'es'],
	['Thai', 'th'],
	['Turkish', 'tr'],
	['Ukrainian', 'uk'],
	['Vietnamese', 'vi'],
];

export const audioOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['audio'] } },
		options: [
			{
				name: 'Speech',
				value: 'speech',
				description: 'Turn text into speech',
				action: 'Create speech from text',
			},
			{
				name: 'Translate',
				value: 'translate',
				description: 'Translate the speech in a recording or video into another language',
				action: 'Translate speech',
			},
			{
				name: 'Voice Change',
				value: 'voiceChange',
				description: 'Say a recording again in another voice',
				action: 'Change the voice of a recording',
			},
		],
		default: 'speech',
	},
];

export const audioFields: INodeProperties[] = [
	/* -------------------------------------------------------------- speech */
	{
		displayName: 'Text',
		name: 'text',
		type: 'string',
		required: true,
		default: '',
		typeOptions: { rows: 4 },
		displayOptions: { show: { resource: ['audio'], operation: ['speech'] } },
		description: 'What to say (up to 5,000 characters)',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['audio'], operation: ['speech'] } },
		options: [
			{
				displayName: 'Emotion',
				name: 'emotion',
				type: 'options',
				options: [
					{ name: 'Angry', value: 'angry' },
					{ name: 'Calm', value: 'calm' },
					{ name: 'Disgusted', value: 'disgusted' },
					{ name: 'Fearful', value: 'fearful' },
					{ name: 'Happy', value: 'happy' },
					{ name: 'Sad', value: 'sad' },
					{ name: 'Surprised', value: 'surprised' },
				],
				default: 'calm',
			},
			{
				displayName: 'Language',
				name: 'language',
				type: 'string',
				default: '',
				description: 'Language of the text, e.g. English',
			},
			{
				displayName: 'Speed',
				name: 'speed',
				type: 'number',
				typeOptions: { minValue: 0.5, maxValue: 2, numberPrecision: 2 },
				default: 1,
				description: 'From 0.5 (slow) to 2 (fast)',
			},
			{
				displayName: 'Voice Name or ID',
				name: 'voice',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getSpeechVoices' },
				default: '',
				description:
					'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
			},
		],
	},

	/* -------------------------------------------------------------- voice change */
	{
		displayName: 'Recording',
		name: 'audio',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['audio'], operation: ['voiceChange'] } },
		description: `The speech to say again (MP3, WAV, M4A or AAC). ${FILE_HINT}.`,
	},
	{
		displayName: 'Voice Name or ID',
		name: 'voice',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getVoiceChangeVoices' },
		required: true,
		default: '',
		displayOptions: { show: { resource: ['audio'], operation: ['voiceChange'] } },
		description:
			'The new voice. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},

	/* -------------------------------------------------------------- translate */
	{
		displayName: 'Source Type',
		name: 'sourceType',
		type: 'options',
		noDataExpression: true,
		options: [
			{ name: 'Audio', value: 'audio' },
			{ name: 'Video', value: 'video' },
		],
		default: 'audio',
		displayOptions: { show: { resource: ['audio'], operation: ['translate'] } },
		description: 'Whether the speech to translate is in an audio file or a video',
	},
	{
		displayName: 'Source File',
		name: 'sourceFile',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['audio'], operation: ['translate'] } },
		description: `The recording (MP3, WAV, M4A, AAC) or video (MP4, MOV). ${FILE_HINT}.`,
	},
	{
		displayName: 'Target Language',
		name: 'targetLanguage',
		type: 'options',
		required: true,
		options: LANGUAGES.map(([name, value]) => ({ name, value })),
		default: 'es',
		displayOptions: { show: { resource: ['audio'], operation: ['translate'] } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['audio'], operation: ['translate'] } },
		options: [
			{
				displayName: 'Voice Name or ID',
				name: 'voice',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getSpeechVoices' },
				default: '',
				description:
					'Voice of the translation; by default a voice of the target language. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
		],
	},
	...createBehaviourFields('audio', OPERATIONS),
];
