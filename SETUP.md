# Setup Guide

## Environment Variables

Create a `.env.local` file in the root directory with your Elasticsearch credentials.

### Option 1: Using Elastic Cloud ID (Recommended)

```env
ELASTIC_CLOUD_ID=your-cloud-id-here
ELASTIC_API_KEY=your-api-key-here
```

### Option 2: Using Elastic Cloud Serverless Endpoint

```env
ELASTIC_ENDPOINT=https://your-endpoint.es.io:443
ELASTIC_API_KEY=your-api-key-here
```

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   - Copy the example above to `.env.local`
   - Fill in your Elasticsearch credentials

3. **Index your videos:**
   ```bash
   npm run index
   ```
   This will create the index and load all videos from `data/videos.json`.

4. **Start the development server:**
   ```bash
   npm run dev
   ```

5. **Open your browser:**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Getting Your Elasticsearch Credentials

### For Elastic Cloud:
1. Log in to [Elastic Cloud](https://cloud.elastic.co)
2. Go to your deployment
3. Find your **Cloud ID** in the deployment details
4. Create an **API Key** in Security > API Keys

### For Elastic Cloud Serverless:
1. Log in to your Elastic Cloud account
2. Navigate to your Serverless project
3. Copy the **Endpoint URL**
4. Create an **API Key** in the Security section

## Troubleshooting

### "Index doesn't exist" error
- Make sure you've run `npm run index` first
- Check that your Elasticsearch credentials are correct

### Connection errors
- Verify your `ELASTIC_CLOUD_ID` or `ELASTIC_ENDPOINT` is correct
- Ensure your `ELASTIC_API_KEY` has the correct permissions
- Check that your Elasticsearch instance is running

### No search results
- Verify that videos were indexed successfully (check the console output from `npm run index`)
- Try searching with different terms
- Check the browser console for any API errors

