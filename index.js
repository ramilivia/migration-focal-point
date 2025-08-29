import 'dotenv/config';
import { GraphQLClient, gql } from 'graphql-request';

const { CONTENT_API_URL, CONTENT_API_TOKEN } = process.env;
if (!CONTENT_API_URL || !CONTENT_API_TOKEN) {
  throw new Error('Set CONTENT_API_URL and CONTENT_API_TOKEN in .env');
}

const client = new GraphQLClient(CONTENT_API_URL, {
  headers: { Authorization: `Bearer ${CONTENT_API_TOKEN}` },
});

const PAGE_SIZE = 100;

// total count
const COUNT_QUERY = gql`
  query {
    assetsConnection(where: { focalPointAppLocal_json_path_exists: "$" }) {
      aggregate { count }
    }
  }
`;

const ASSETS_QUERY = gql`
  query($first: Int!, $skip: Int!) {
    assets(
      where: { focalPointAppLocal_json_path_exists: "$" }
      orderBy: id_ASC
      first: $first
      skip: $skip
    ) {
      id
      focalPointAppLocal
    }
  }
`;

const UPDATE_MUTATION = gql`
mutation($id: ID!, $focalPointApp: Json!) {
    updateAsset(where: { id: $id }, data: { focalPointApp: $focalPointApp }) { id }
    publishAsset(where: { id: $id }) { id }
  }
`;


(async () => {
    const { assetsConnection } = await client.request(COUNT_QUERY);
    const totalAssets = assetsConnection.aggregate.count;
    console.log(`Found ${totalAssets} assets to migrate.`);
    let processed = 0;
    while (processed < totalAssets) {
        const { assets } = await client.request(ASSETS_QUERY, {
          first: PAGE_SIZE,
          skip: processed,
        });
    
        for (const asset of assets) {
          try {
            await client.request(UPDATE_MUTATION , {
              id: asset.id,
              focalPointApp: asset.focalPointAppLocal
            });
            processed ++;
            console.log(`Migrated ${asset.id} - ${processed}/${totalAssets}`);
          } catch (error) {
            console.error(`Error migrating ${asset.id}:`, error);
          }
        }
    
        
        console.log(`Progress: ${processed}/${totalAssets}`);
      }
      console.log(`Migration complete.`);

})();

