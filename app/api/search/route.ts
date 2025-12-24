import { NextRequest, NextResponse } from 'next/server';
import { Client } from '@elastic/elasticsearch';

// Create Elasticsearch client with proper error handling
function createElasticsearchClient(): Client | null {
  const elasticEndpoint = process.env.ELASTIC_ENDPOINT;
  const elasticCloudId = process.env.ELASTIC_CLOUD_ID;
  const elasticApiKey = process.env.ELASTIC_API_KEY;

  if (!elasticApiKey) {
    console.error('ELASTIC_API_KEY is not set');
    return null;
  }

  try {
    if (elasticEndpoint) {
      return new Client({
        node: elasticEndpoint,
        auth: {
          apiKey: elasticApiKey,
        },
      });
    } else if (elasticCloudId) {
      return new Client({
        cloud: {
          id: elasticCloudId,
        },
        auth: {
          apiKey: elasticApiKey,
        },
      });
    }
  } catch (error: any) {
    console.error('Failed to create Elasticsearch client:', error.message);
    return null;
  }

  return null;
}

const client = createElasticsearchClient();

const INDEX_NAME = 'youtube-videos';

export async function GET(request: NextRequest) {
  try {
    if (!client) {
      return NextResponse.json(
        { error: 'Elasticsearch not configured', message: 'Please set ELASTIC_API_KEY and either ELASTIC_ENDPOINT or ELASTIC_CLOUD_ID' },
        { status: 500 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('q') || '';

    if (!query.trim()) {
      return NextResponse.json({ results: [], total: 0 });
    }

    // Check if index exists, if not return empty results
    const indexExists = await client.indices.exists({ index: INDEX_NAME });
    if (!indexExists) {
      return NextResponse.json({ results: [], total: 0 });
    }

    const response = await client.search({
      index: INDEX_NAME,
      body: {
        query: {
          multi_match: {
            query: query,
            fields: ['title^3', 'description^2', 'tags^2'],
            fuzziness: 'AUTO',
            type: 'best_fields',
          },
        },
        highlight: {
          fields: {
            title: {},
            description: {},
            tags: {},
          },
          fragment_size: 150,
          number_of_fragments: 2,
        },
        size: 20,
      },
    });

    const results = response.hits.hits.map((hit: any) => ({
      id: hit._source.id,
      title: hit._source.title,
      description: hit._source.description,
      thumbnail_url: hit._source.thumbnail_url,
      video_url: hit._source.video_url,
      tags: hit._source.tags,
      published_date: hit._source.published_date,
      highlights: hit.highlight || {},
      score: hit._score,
    }));

    return NextResponse.json({
      results,
      total: typeof response.hits.total === 'object' 
        ? response.hits.total.value 
        : response.hits.total,
    });
  } catch (error: any) {
    console.error('Elasticsearch error:', error);
    return NextResponse.json(
      { error: 'Search failed', message: error.message },
      { status: 500 }
    );
  }
}

