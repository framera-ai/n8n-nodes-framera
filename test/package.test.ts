import { existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import type { INodeProperties } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';

import { FrameraApi } from '../credentials/FrameraApi.credentials';
import { Framera } from '../nodes/Framera/Framera.node';
import { PACKAGE_VERSION } from '../nodes/Framera/GenericFunctions';

const root = join(__dirname, '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const NODE_TYPE = `${pkg.name}.framera`;

describe('package', () => {
	it('is a scoped n8n community package', () => {
		expect(pkg.name).toBe('@framera/n8n-nodes-framera');
		expect(pkg.keywords).toContain('n8n-community-node-package');
		expect(PACKAGE_VERSION).toBe(pkg.version);
	});

	it('points n8n at the built node and credential', () => {
		const sources = [...pkg.n8n.nodes, ...pkg.n8n.credentials].map((p: string) =>
			p.replace(/^dist\//, '').replace(/\.js$/, '.ts'),
		);
		for (const source of sources) expect(existsSync(join(root, source)), source).toBe(true);
	});

	it('credential tests GET /v1/balance with a bearer key', () => {
		const credential = new FrameraApi();
		expect(credential.name).toBe('frameraApi');
		expect(credential.test.request.url).toBe('/v1/balance');
		expect(credential.authenticate.properties.headers?.Authorization).toBe(
			'=Bearer {{$credentials.apiKey}}',
		);
		const apiKey = credential.properties.find((p) => p.name === 'apiKey');
		expect(apiKey?.typeOptions?.password).toBe(true);
	});
});

describe('workflows', () => {
	const dir = join(root, 'workflows');
	const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
	const properties = new Framera().description.properties as INodeProperties[];

	/** Parameter names shown for this resource and operation. */
	const visibleNames = (resource: string, operation: string) =>
		new Set(
			properties
				.filter((p) => {
					const show = p.displayOptions?.show;
					if (!show) return true;
					if (show.resource && !show.resource.includes(resource)) return false;
					if (show.operation && !show.operation.includes(operation)) return false;
					return true;
				})
				.map((p) => p.name),
		);

	it('has the four examples', () => {
		expect(files).toHaveLength(4);
	});

	for (const file of files) {
		it(`${file} is an importable workflow using the Framera node`, () => {
			const workflow = JSON.parse(readFileSync(join(dir, file), 'utf8'));
			expect(typeof workflow.name).toBe('string');
			expect(Array.isArray(workflow.nodes)).toBe(true);
			expect(typeof workflow.connections).toBe('object');

			const names = workflow.nodes.map((n: { name: string }) => n.name);
			expect(new Set(names).size).toBe(names.length);
			for (const node of workflow.nodes) {
				expect(node).toMatchObject({ parameters: expect.any(Object), id: expect.any(String) });
				expect(typeof node.type).toBe('string');
				expect(typeof node.typeVersion).toBe('number');
				expect(node.position).toHaveLength(2);
				expect(node.credentials).toBeUndefined();
			}
			for (const [from, outputs] of Object.entries<{ main: { node: string }[][] }>(
				workflow.connections,
			)) {
				expect(names).toContain(from);
				for (const link of outputs.main.flat()) expect(names).toContain(link.node);
			}

			const framera = workflow.nodes.filter((n: { type: string }) => n.type === NODE_TYPE);
			expect(framera.length).toBeGreaterThan(0);
			for (const node of framera) {
				const { resource, operation } = node.parameters;
				const allowed = visibleNames(resource, operation);
				for (const key of Object.keys(node.parameters))
					expect(allowed, `${file}: ${key}`).toContain(key);
			}
		});
	}
});
