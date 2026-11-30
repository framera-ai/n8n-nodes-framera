import type { INodePropertyOptions, INodeProperties } from 'n8n-workflow';

/** Video, avatar and UGC shapes (the API's ASPECT_RATIOS). */
export const aspectRatioOptions: INodePropertyOptions[] = [
	{ name: '1:1 (Square)', value: '1:1' },
	{ name: '16:9 (Landscape)', value: '16:9' },
	{ name: '21:9 (Cinema)', value: '21:9' },
	{ name: '3:4 (Portrait)', value: '3:4' },
	{ name: '4:3 (Classic)', value: '4:3' },
	{ name: '9:16 (Vertical)', value: '9:16' },
];

/** Image shapes (the API's IMAGE_ASPECT_RATIOS). */
export const imageAspectRatioOptions: INodePropertyOptions[] = [
	{ name: '1:1', value: '1:1' },
	{ name: '16:9', value: '16:9' },
	{ name: '2:3', value: '2:3' },
	{ name: '3:2', value: '3:2' },
	{ name: '3:4', value: '3:4' },
	{ name: '4:3', value: '4:3' },
	{ name: '9:16', value: '9:16' },
];

export const avatarResolutionOptions: INodePropertyOptions[] = [
	{ name: '1080p', value: '1080p' },
	{ name: '720p', value: '720p' },
];

export const FILE_HINT = 'A public https URL, or an upload ID (upload_...)';

/**
 * "Wait for Result" and the create options every create operation shares: polling, timeout,
 * Idempotency-Key, webhook URL and metadata.
 */
export function createBehaviourFields(resource: string, operations: string[]): INodeProperties[] {
	const show = { resource: [resource], operation: operations };
	return [
		{
			displayName: 'Wait for Result',
			name: 'waitForResult',
			type: 'boolean',
			default: true,
			displayOptions: { show },
			description:
				'Whether to wait until the job has finished and return the finished job with its output URLs. Off returns the queued job straight away.',
		},
		{
			displayName: 'Options',
			name: 'options',
			type: 'collection',
			placeholder: 'Add Option',
			default: {},
			displayOptions: { show },
			options: [
				{
					displayName: 'Idempotency Key',
					name: 'idempotencyKey',
					type: 'string',
					default: '',
					description:
						'Makes the request safe to repeat: the same key returns the first job instead of starting a second one. Up to 200 characters.',
				},
				{
					displayName: 'Metadata',
					name: 'metadata',
					type: 'fixedCollection',
					placeholder: 'Add Metadata',
					default: {},
					typeOptions: { multipleValues: true },
					description: 'Up to 20 values you want back on the job, such as your own order ID',
					options: [
						{
							displayName: 'Values',
							name: 'values',
							values: [
								{
									displayName: 'Key',
									name: 'key',
									type: 'string',
									default: '',
								},
								{
									displayName: 'Value',
									name: 'value',
									type: 'string',
									default: '',
								},
							],
						},
					],
				},
				{
					displayName: 'Poll Interval (Seconds)',
					name: 'pollInterval',
					type: 'number',
					typeOptions: { minValue: 1 },
					default: 10,
					description: 'How often to check the job while waiting for the result',
				},
				{
					displayName: 'Timeout (Minutes)',
					name: 'timeout',
					type: 'number',
					typeOptions: { minValue: 1 },
					default: 30,
					description:
						'Stop waiting after this long. The job keeps running and can be fetched later with Job > Get.',
				},
				{
					displayName: 'Webhook URL',
					name: 'webhookUrl',
					type: 'string',
					default: '',
					placeholder: 'https://example.com/framera-events',
					description: 'An https URL Framera posts the job events to',
				},
			],
		},
	];
}
