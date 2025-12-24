/**
 * Standalone script to index videos from data/videos.json into Elasticsearch
 * 
 * Usage: npx tsx index-data.ts
 * 
 * Requirements:
 * - .env.local file with ELASTIC_ENDPOINT and ELASTIC_API_KEY
 * - data/videos.json file with video data
 */

// Load environment variables FIRST
import * as dotenv from 'dotenv';
import * as path from 'path';

// Try loading .env.local first, then fall back to .env
const envPath = path.join(process.cwd(), '.env.local');
dotenv.config({ path: envPath });
dotenv.config(); // Fallback to .env

import { Client } from '@elastic/elasticsearch';
import * as fs from 'fs';

// Configuration
const INDEX_NAME = 'youtube-videos';
const VIDEOS_FILE = path.join(process.cwd(), 'data', 'videos.json');

// Video interface
interface Video {
  id: string;
  title: string;
  description: string;
  thumbnail_url: string;
  video_url: string;
  tags: string[];
  published_date: string;
}

// Validate and create Elasticsearch client
function createClient(): Client {
  const elasticEndpoint = process.env.ELASTIC_ENDPOINT;
  const elasticCloudId = process.env.ELASTIC_CLOUD_ID;
  const elasticApiKey = process.env.ELASTIC_API_KEY;

  console.log('🔍 Checking environment variables...');
  console.log(`   ELASTIC_ENDPOINT: ${elasticEndpoint ? '✅ Set' : '❌ Not set'}`);
  console.log(`   ELASTIC_CLOUD_ID: ${elasticCloudId ? '✅ Set' : '⚠️  Not set (OK if using ELASTIC_ENDPOINT)'}`);
  console.log(`   ELASTIC_API_KEY: ${elasticApiKey ? '✅ Set (length: ' + elasticApiKey.length + ')' : '❌ Not set'}`);

  if (!elasticApiKey) {
    console.error('\n❌ Error: ELASTIC_API_KEY is not set.');
    console.error('   Please create a .env.local file with your Elasticsearch credentials.');
    process.exit(1);
  }

  if (!elasticEndpoint && !elasticCloudId) {
    console.error('\n❌ Error: Neither ELASTIC_ENDPOINT nor ELASTIC_CLOUD_ID is set.');
    console.error('   Please set one of these in your .env.local file.');
    process.exit(1);
  }

  try {
    if (elasticEndpoint) {
      console.log('🔗 Connecting using ELASTIC_ENDPOINT (Serverless mode)...\n');
      return new Client({
        node: elasticEndpoint,
        auth: {
          apiKey: elasticApiKey,
        },
      });
    } else {
      console.log('🔗 Connecting using ELASTIC_CLOUD_ID...\n');
      return new Client({
        cloud: {
          id: elasticCloudId!,
        },
        auth: {
          apiKey: elasticApiKey,
        },
      });
    }
  } catch (error: any) {
    console.error('❌ Error creating Elasticsearch client:', error.message);
    if (error.message.includes('Cloud ID must be in the format')) {
      console.error('   Your ELASTIC_CLOUD_ID appears to be invalid.');
      console.error('   Consider using ELASTIC_ENDPOINT instead for serverless deployments.');
    }
    process.exit(1);
  }
}

// Normalize date format to ISO 8601 (YYYY-MM-DD)
function normalizeDate(dateString: string): string {
  // Match dates like "2023-10-7" or "2023-1-5" and pad with zeros
  const datePattern = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
  const match = dateString.match(datePattern);
  
  if (match) {
    const [, year, month, day] = match;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  
  // If already in correct format or can't parse, return as-is
  return dateString;
}

// Load and validate videos from JSON file
function loadVideos(): Video[] {
  try {
    if (!fs.existsSync(VIDEOS_FILE)) {
      console.error(`❌ Error: ${VIDEOS_FILE} not found.`);
      process.exit(1);
    }

    const fileContent = fs.readFileSync(VIDEOS_FILE, 'utf-8');
    const videos: Video[] = JSON.parse(fileContent);

    if (!Array.isArray(videos) || videos.length === 0) {
      console.error('❌ Error: videos.json must contain a non-empty array of videos.');
      process.exit(1);
    }

    // Normalize dates and validate videos
    const normalizedVideos = videos.map((video, index) => {
      if (!video.published_date) {
        console.warn(`⚠️  Warning: Video ${video.id || index + 1} is missing published_date`);
        return video;
      }
      
      const normalizedDate = normalizeDate(video.published_date);
      if (normalizedDate !== video.published_date) {
        console.log(`📅 Normalized date for video ${video.id}: "${video.published_date}" → "${normalizedDate}"`);
      }
      
      return {
        ...video,
        published_date: normalizedDate,
      };
    });

    return normalizedVideos;
  } catch (error: any) {
    console.error(`❌ Error reading ${VIDEOS_FILE}:`, error.message);
    process.exit(1);
  }
}

// Main indexing function
async function indexVideos() {
  const client = createClient();
  const videos = loadVideos();

  console.log(`📚 Loaded ${videos.length} video(s) from ${VIDEOS_FILE}\n`);

  try {
    // Step 1: Delete index if it exists
    const indexExists = await client.indices.exists({ index: INDEX_NAME });
    if (indexExists) {
      console.log(`🗑️  Deleting existing index: ${INDEX_NAME}...`);
      await client.indices.delete({ index: INDEX_NAME });
      console.log('✅ Index deleted successfully\n');
    }

    // Step 2: Create index with mappings
    console.log(`📝 Creating index: ${INDEX_NAME}...`);
    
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

    // Only add shard/replica settings for non-serverless (Cloud ID)
    // Serverless mode (ELASTIC_ENDPOINT) manages these automatically
    if (process.env.ELASTIC_CLOUD_ID && !process.env.ELASTIC_ENDPOINT) {
      indexBody.settings = {
        number_of_shards: 1,
        number_of_replicas: 0,
      };
    }

    await client.indices.create({
      index: INDEX_NAME,
      body: indexBody,
    });
    console.log('✅ Index created successfully\n');

    // Step 3: Bulk index videos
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
          console.error(`   - Document ${item.index._id}: ${item.index.error.reason}`);
        }
      });
      process.exit(1);
    }

    console.log(`✅ Successfully indexed ${videos.length} video(s)!\n`);

    // Step 4: Verify indexing
    const countResponse = await client.count({ index: INDEX_NAME });
    console.log(`📊 Total documents in index: ${countResponse.count}`);

    console.log('\n🎉 Indexing complete!');
    console.log(`\n💡 You can now search your videos at http://localhost:3000`);
  } catch (error: any) {
    console.error('\n❌ Error during indexing:', error.message);
    if (error.meta?.body) {
      console.error('Details:', JSON.stringify(error.meta.body, null, 2));
    }
    process.exit(1);
  }
}

// Run the script
indexVideos();

