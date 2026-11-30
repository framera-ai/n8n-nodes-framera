import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

import type { ParamGetter } from './builders';
import { buildJobListQuery, buildRequest, idempotencyHeaders } from './builders';
import type { FrameraJob } from './GenericFunctions';
import { assertJobSucceeded, frameraApiRequest, waitForJob } from './GenericFunctions';
import { accountFields, accountOperations } from './descriptions/AccountDescription';
import { audioFields, audioOperations } from './descriptions/AudioDescription';
import { avatarFields, avatarOperations } from './descriptions/AvatarDescription';
import { filmFields, filmOperations } from './descriptions/FilmDescription';
import { imageFields, imageOperations } from './descriptions/ImageDescription';
import { jobFields, jobOperations } from './descriptions/JobDescription';
import { swapFields, swapOperations } from './descriptions/SwapDescription';
import { toolFields, toolOperations } from './descriptions/ToolDescription';
import { ugcAdFields, ugcAdOperations } from './descriptions/UgcAdDescription';

/** Most jobs a page of GET /v1/jobs can hold. */
const MAX_PAGE = 100;

async function loadModels(this: ILoadOptionsFunctions): Promise<IDataObject> {
	return frameraApiRequest.call(this, 'GET', '/v1/models');
}

function audioModel(models: IDataObject, operation: string): IDataObject | undefined {
	return ((models.audio ?? []) as IDataObject[]).find((m) => m.operation === operation);
}

const byName = (a: INodePropertyOptions, b: INodePropertyOptions) => a.name.localeCompare(b.name);

export class Framera implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Framera',
		name: 'framera',
		icon: 'file:framera.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Make AI films, talking avatars, UGC ads, images and audio with Framera',
		defaults: {
			name: 'Framera',
		},
		usableAsTool: true,
		inputs: ['main'],
		outputs: ['main'],
		credentials: [
			{
				name: 'frameraApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Account', value: 'account' },
					{ name: 'Audio', value: 'audio' },
					{ name: 'Avatar', value: 'avatar' },
					{ name: 'Film', value: 'film' },
					{ name: 'Image', value: 'image' },
					{ name: 'Job', value: 'job' },
					{ name: 'Swap', value: 'swap' },
					{ name: 'Tool', value: 'tool' },
					{ name: 'UGC Ad', value: 'ugcAd' },
				],
				default: 'film',
			},
			...accountOperations,
			...accountFields,
			...audioOperations,
			...audioFields,
			...avatarOperations,
			...avatarFields,
			...filmOperations,
			...filmFields,
			...imageOperations,
			...imageFields,
			...jobOperations,
			...jobFields,
			...swapOperations,
			...swapFields,
			...toolOperations,
			...toolFields,
			...ugcAdOperations,
			...ugcAdFields,
		],
	};

	methods = {
		loadOptions: {
			async getImageModels(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const models = await loadModels.call(this);
				return ((models.image ?? []) as IDataObject[])
					.map((m) => ({
						name: `${String(m.name ?? m.id)}${m.paused ? ' (paused)' : ''}`,
						value: String(m.id),
					}))
					.sort(byName);
			},

			async getSpeechVoices(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const models = await loadModels.call(this);
				const voices = (audioModel(models, 'speech')?.voices ?? []) as IDataObject[];
				return voices
					.map((v) => ({
						name: v.language ? `${String(v.name)} (${String(v.language)})` : String(v.name),
						value: String(v.id),
					}))
					.sort(byName);
			},

			async getVoiceChangeVoices(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const models = await loadModels.call(this);
				const voices = (audioModel(models, 'voice-change')?.voices ?? []) as IDataObject[];
				return voices
					.map((v) => ({
						name: String(v.name),
						value: String(v.id),
						description: v.description ? String(v.description) : undefined,
					}))
					.sort(byName);
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			const get: ParamGetter = (name, fallback) =>
				fallback === undefined
					? this.getNodeParameter(name, i)
					: this.getNodeParameter(name, i, fallback as never);

			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;

				if (resource === 'job' && operation === 'list') {
					const returnAll = get('returnAll', false) as boolean;
					const limit = returnAll ? Number.POSITIVE_INFINITY : Number(get('limit', 50));
					const jobs: IDataObject[] = [];
					let startingAfter: string | undefined;
					for (;;) {
						const pageSize = Math.min(MAX_PAGE, limit - jobs.length);
						const page = await frameraApiRequest.call(
							this,
							'GET',
							'/v1/jobs',
							undefined,
							buildJobListQuery(get, pageSize, startingAfter),
							{},
							i,
						);
						const data = (page.data ?? []) as IDataObject[];
						jobs.push(...data);
						const last = data[data.length - 1];
						if (!page.hasMore || !last || jobs.length >= limit) break;
						startingAfter = String(last.id);
					}
					for (const job of jobs.slice(0, limit)) {
						returnData.push({ json: job, pairedItem: { item: i } });
					}
					continue;
				}

				let request;
				try {
					request = buildRequest(resource, operation, get);
				} catch (error) {
					if (error instanceof NodeOperationError || error instanceof NodeApiError) throw error;
					throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
				}

				let result = await frameraApiRequest.call(
					this,
					request.method,
					request.path,
					request.body,
					request.qs,
					request.isCreate ? idempotencyHeaders(get) : {},
					i,
				);

				if (request.isCreate && (get('waitForResult', true) as boolean)) {
					const options = (get('options', {}) ?? {}) as IDataObject;
					const job = await waitForJob.call(
						this,
						result as FrameraJob,
						{
							intervalSeconds: Number(options.pollInterval ?? 10),
							timeoutSeconds: Number(options.timeout ?? 30) * 60,
						},
						i,
					);
					// With "Continue On Fail" a failed job is passed on as it is (status and error on it).
					if (!this.continueOnFail()) assertJobSucceeded(this.getNode(), job, i);
					result = job;
				}

				returnData.push({ json: result, pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				throw error;
			}
		}

		return [returnData];
	}
}
