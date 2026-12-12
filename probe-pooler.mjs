import pg from "pg";

const REF = "ttymocksmjgbvynvdefo";
const PWD = "kwakubaawine";
const REGIONS = [
  "us-east-1", "us-east-2", "us-west-1", "us-west-2",
  "eu-west-1", "eu-west-2", "eu-west-3", "eu-central-1", "eu-central-2", "eu-north-1",
  "ap-southeast-1", "ap-southeast-2", "ap-northeast-1", "ap-northeast-2", "ap-south-1", "ap-east-1",
  "sa-east-1", "ca-central-1",
];

for (const prefix of ["aws-0", "aws-1"]) {
  for (const region of REGIONS) {
    const host = `${prefix}-${region}.pooler.supabase.com`;
    const client = new pg.Client({
      host,
      port: 6543,
      user: `postgres.${REF}`,
      password: PWD,
      database: "postgres",
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 4000,
    });
    try {
      await client.connect();
      const res = await client.query("select current_database() as db");
      console.log(`SUCCESS ${host} -> ${res.rows[0].db}`);
      await client.end();
      process.exit(0);
    } catch (err) {
      await client.end().catch(() => {});
    }
  }
}
console.log("NO_MATCH");
process.exit(1);
