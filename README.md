# @framera/n8n-nodes-framera

An [n8n](https://n8n.io) community node for the [Framera API](https://developer.framera.ai). Make AI films, talking avatar videos, UGC product ads, images and face swaps from your n8n workflows.

Highest quality, lowest price.

- [Install](#install)
- [Credentials](#credentials)
- [Operations](#operations)
- [How jobs work](#how-jobs-work)
- [Example](#example)
- [Example workflows](#example-workflows)
- [Links](#links)

## Install

In n8n, open **Settings → Community nodes → Install**, enter `@framera/n8n-nodes-framera` and confirm.

Self-hosted n8n without the UI installer:

```bash
cd ~/.n8n/nodes
npm install @framera/n8n-nodes-framera
```

Restart n8n and search for **Framera** in the nodes panel.

## Credentials

1. Create an API key at https://developer.framera.ai/console/keys. Keys start with `fr_live_`.
2. In n8n, add a **Framera API** credential and paste the key.
3. Click **Test**. n8n checks the key against your balance (`GET /v1/balance`).

Leave **Base URL** as `https://api.framera.ai`.

The key spends your Framera balance, so keep it in n8n credentials and share workflows without it.

## Operations

| Resource | Operations |
| --- | --- |
| **Film** | Create From Text (text to video), Create From Image (image to video) |
| **Avatar** | Create a talking video from a photo plus a script (read in a preset voice) or a recording |
| **UGC Ad** | Create a UGC-style product ad; Framera writes the script unless you send one |
| **Image** | Create one to four images with any image model |
| **Tool** | Upscale, Remove Background |
| **Swap** | Put the person in a photo into a video clip |
| **Job** | Get, Get Many, Cancel |
| **Account** | Get Balance, List Models, Get Quote |

Film settings: prompt, duration (5 to 60 seconds in steps of 5), resolution (480p, 720p, 1080p), aspect ratio (16:9, 9:16, 1:1, 21:9, 4:3, 3:4), sound on or off, and for films from text up to 4 reference images, 3 reference clips and 3 reference voices.

Wherever a node field takes a file (photo, clip, recording), give a public `https://` URL or the `upload_...` ID of a file sent with the API's uploads endpoint.

Voices and image models are loaded from your account (`GET /v1/models`), so the lists always match what the API accepts. The **Voice** list on Avatar and UGC Ad shows the avatar model's preset voices, each with its language; leave it empty and Framera picks a voice that fits the photo.

## How jobs work

Every create operation starts a job. With **Wait for Result** on (the default) the node checks the job every 10 seconds until it has succeeded, then outputs the finished job:

```json
{
  "id": "6f1c…",
  "object": "job",
  "type": "video",
  "status": "succeeded",
  "outputs": [{ "type": "video", "url": "https://…", "expiresAt": "…" }],
  "error": null
}
```

- Use `{{ $json.outputs[0].url }}` in the next node. Output links work for an hour; fetch the job again with **Job → Get** for a fresh link.
- If the job fails, the node stops with the job's error. With **Settings → On Error → Continue** the failed job is passed on instead.
- Change the check interval and the time limit (default 30 minutes) under **Options**. If the limit passes, the job keeps running; pick it up later with **Job → Get**.
- Turn **Wait for Result** off to get the queued job straight away, for example when you use a **Webhook URL** to hear about finished jobs.

**Idempotency Key** (under Options) makes a create safe to repeat: the same key returns the first job instead of starting a second one. Use something unique to the thing you are making, such as `{{ 'post-' + $json.guid }}`.

**Metadata** (under Options) stores up to 20 values on the job, such as your own order or row ID.

API errors come back with the API's own message, for example `Invalid API key`, `Your balance is too low` or the exact field that was wrong.

## Example

A film from text, waiting for the result:

1. Add a **Framera** node. Resource **Film**, Operation **Create From Text**.
2. Prompt: `A lighthouse keeper climbs the stairs as a storm rolls in, rain on the windows, warm lamp light`.
3. Duration: `15`. Under Additional Fields set Aspect Ratio `9:16` and Resolution `1080p`.
4. Run it. The output has the finished job; the film is at `outputs[0].url`.

To save the film or post it somewhere, add an **HTTP Request** node with URL `{{ $json.outputs[0].url }}` and Response Format **File**, then pass the file to Google Drive, YouTube, S3 or any node that takes a file.

## Example workflows

The [`workflows`](./workflows) folder has four workflows to import (**Workflows → Import from File**):

1. Blog post (RSS) → film
2. New product (webhook, e.g. from Shopify) → UGC ad
3. Google Sheet row → talking avatar video
4. Daily schedule → film → YouTube upload

See [workflows/README.md](./workflows/README.md).

## Links

- API docs: https://developer.framera.ai/docs
- API keys: https://developer.framera.ai/console/keys
- Developer platform: https://developer.framera.ai
- n8n community nodes: https://docs.n8n.io/integrations/community-nodes/

## License

[MIT](./LICENSE)
