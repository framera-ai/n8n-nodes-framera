# Example workflows

Four n8n workflows that use the Framera node. Import one with **Workflows → Import from File** (or paste the JSON into the editor), then pick your credentials in each node that asks for them. No credentials are stored in these files.

All of them need the Framera community node installed and a **Framera API** credential (create a key at https://developer.framera.ai/console/keys).

Output links on a finished job work for an hour. Download the file in the workflow (as in example 4) if you want to keep it.

## 1. Blog post (RSS) → film

`01-blog-rss-to-film.json`

**RSS Feed Trigger** checks your blog feed every hour. For each new post, **Framera → Film → Create From Text** makes a 30-second 1080p film from the post's title and summary and waits for it. **Edit Fields** returns the post link, the job ID and the film URL.

Set up: replace `https://example.com/blog/feed.xml` with your feed. The Idempotency Key is built from the post's GUID, so a post that is picked up twice is only made once.

## 2. New product (webhook) → UGC ad

`02-product-webhook-to-ugc-ad.json`

A **Webhook** receives product data. **Framera → UGC Ad → Create** makes a 15-second vertical ad from the product's name, description (HTML stripped) and up to four images; Framera writes the script. **Edit Fields** returns the product name, the script and the ad URL.

Set up for Shopify: in Shopify admin open **Settings → Notifications → Webhooks**, create a **Product creation** webhook in JSON format and paste the workflow's production webhook URL. Any other system works too if it posts JSON with `title`, `body_html`, `id` and `images: [{ "src": "https://…" }]`. Add **Presenter Photo** under Additional Fields for a talking presenter.

## 3. Google Sheet row → talking avatar video

`03-sheet-row-to-talking-avatar.json`

**Google Sheets Trigger** watches a sheet for new rows. For each row, **Framera → Avatar → Create** makes a talking video of the photo reading the script. **Edit Fields** returns the row number, the job ID and the video URL.

Set up: pick your spreadsheet and sheet in the trigger. The sheet needs these columns:

| photo_url | script | voice |
| --- | --- | --- |
| https://…/face.jpg | Hi, I'm Sam from the support team… | (optional) a voice ID |

Voice IDs are the avatar model's preset `voices` under **Account → List Models** (each with its `name` and `language`). Empty means Framera picks a voice that fits the photo.

## 4. Daily schedule → film → YouTube

`04-daily-film-to-youtube.json`

**Schedule Trigger** runs every day at 09:00. **Framera → Film → Create From Text** makes a 30-second 1080p film (polling every 15 seconds, up to 45 minutes). **HTTP Request** downloads the film as a file, and **YouTube → Video → Upload** uploads it as a private video.

Set up: add your YouTube (Google OAuth2) credential to the YouTube node and change the prompt, title and privacy to suit your channel. The Idempotency Key is the date, so running it twice on the same day reuses that day's film instead of making a second one.
