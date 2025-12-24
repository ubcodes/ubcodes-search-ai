// Load environment variables FIRST
import * as dotenv from 'dotenv';
import * as path from 'path';

// Try loading .env.local first, then fall back to .env
const envPath = path.join(process.cwd(), '.env.local');
dotenv.config({ path: envPath });
// Also try .env as fallback
dotenv.config();

import { Client } from '@elastic/elasticsearch';
import * as fs from 'fs';

// Validate environment variables
const elasticEndpoint = process.env.ELASTIC_ENDPOINT;
const elasticCloudId = process.env.ELASTIC_CLOUD_ID;
const elasticApiKey = process.env.ELASTIC_API_KEY;

// Debug: Show what was loaded (mask sensitive data)
console.log('🔍 Checking environment variables...');
console.log(`   ELASTIC_ENDPOINT: ${elasticEndpoint ? '✅ Set' : '❌ Not set'}`);
console.log(`   ELASTIC_CLOUD_ID: ${elasticCloudId ? '✅ Set' : '⚠️  Not set (OK if using ELASTIC_ENDPOINT)'}`);
console.log(`   ELASTIC_API_KEY: ${elasticApiKey ? '✅ Set (length: ' + elasticApiKey.length + ')' : '❌ Not set'}`);

if (!elasticApiKey) {
  console.error('\n❌ Error: ELASTIC_API_KEY is not set in your environment variables.');
  console.error('   Please check your .env.local file exists in the project root.');
  console.error('   Make sure it contains: ELASTIC_API_KEY=your-api-key');
  console.error('   See SETUP.md for instructions.');
  process.exit(1);
}

if (!elasticEndpoint && !elasticCloudId) {
  console.error('❌ Error: Neither ELASTIC_ENDPOINT nor ELASTIC_CLOUD_ID is set.');
  console.error('   Please set one of these in your .env.local file.');
  console.error('   See SETUP.md for instructions.');
  process.exit(1);
}

// Support both connection methods: endpoint (for serverless) or cloud ID
let client: Client;
try {
  if (elasticEndpoint) {
    console.log('🔗 Connecting using ELASTIC_ENDPOINT...');
    client = new Client({
      node: elasticEndpoint,
      auth: {
        apiKey: elasticApiKey,
      },
    });
  } else if (elasticCloudId) {
    console.log('🔗 Connecting using ELASTIC_CLOUD_ID...');
    client = new Client({
      cloud: {
        id: elasticCloudId,
      },
      auth: {
        apiKey: elasticApiKey,
      },
    });
  } else {
    throw new Error('No valid connection method found');
  }
} catch (error: any) {
  console.error('❌ Error creating Elasticsearch client:', error.message);
  if (error.message.includes('Cloud ID must be in the format')) {
    console.error('   Your ELASTIC_CLOUD_ID appears to be invalid.');
    console.error('   Cloud ID should be in the format "name:base64string"');
    console.error('   Consider using ELASTIC_ENDPOINT instead if you have a serverless deployment.');
  }
  process.exit(1);
}

const INDEX_NAME = 'youtube-videos';

interface Video {
  id: string;
  title: string;
  description: string;
  thumbnail_url: string;
  video_url: string;
  tags: string[];
  published_date: string;
}

async function indexVideos() {
  try {
    console.log('🚀 Starting video indexing...');

    // Read videos.json
    const videosPath = path.join(process.cwd(), 'data', 'videos.json');
    const videosData = fs.readFileSync(videosPath, 'utf-8');
    const videos: Video[] = JSON.parse(videosData);

    console.log(`📚 Found ${videos.length} videos to index`);

    // Check if index exists, create if it doesn't
    const indexExists = await client.indices.exists({ index: INDEX_NAME });
    
    if (indexExists) {
      console.log('⚠️  Index already exists. Deleting it...');
      await client.indices.delete({ index: INDEX_NAME });
    }

    // Create index with mapping
    console.log('📝 Creating index with mapping...');
    // Note: Serverless mode doesn't allow number_of_shards and number_of_replicas settings
    const indexBody: any = {
      mappings: {
        properties: {
          id: { type: 'keyword' },
          title: {
            type: 'text',
            analyzer: 'standard',
            fields: {
              keyword: { type: 'keyword' },
            },
          },
          description: {
            type: 'text',
            analyzer: 'standard',
          },
          thumbnail_url: { type: 'keyword' },
          video_url: { type: 'keyword' },
          tags: {
            type: 'text',
            analyzer: 'standard',
            fields: {
              keyword: { type: 'keyword' },
            },
          },
          published_date: { type: 'date' },
        },
      },
    };

    // Only add settings if not using serverless (when using Cloud ID, not endpoint)
    // Serverless mode (ELASTIC_ENDPOINT) manages shards/replicas automatically
    if (elasticCloudId && !elasticEndpoint) {
      indexBody.settings = {
        number_of_shards: 1,
        number_of_replicas: 0,
      };
    }

    await client.indices.create({
      index: INDEX_NAME,
      body: indexBody,
    });

    console.log('✅ Index created successfully');

    // Index videos
    console.log('📤 Indexing videos...');
    const body = videos.flatMap((video) => [
      { index: { _index: INDEX_NAME, _id: video.id } },
      video,
    ]);

    const bulkResponse = await client.bulk({ refresh: true, body });

    if (bulkResponse.errors) {
      console.error('❌ Some documents failed to index:');
      bulkResponse.items.forEach((item: any) => {
        if (item.index?.error) {
          console.error(`  - Document ${item.index._id}: ${item.index.error.reason}`);
        }
      });
    } else {
      console.log('✅ All videos indexed successfully!');
    }

    // Verify indexing
    const countResponse = await client.count({ index: INDEX_NAME });
    console.log(`📊 Total documents in index: ${countResponse.count}`);

    console.log('🎉 Indexing complete!');
  } catch (error: any) {
    console.error('❌ Error indexing videos:', error.message);
    if (error.meta?.body) {
      console.error('Details:', JSON.stringify(error.meta.body, null, 2));
    }
    process.exit(1);
  }
}

indexVideos();

