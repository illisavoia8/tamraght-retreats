import EmbeddedPostgres from "embedded-postgres";
import path from "path";

const dataDir = path.join(process.cwd(), "data", "pg-cluster");

async function main() {
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: "tamraght",
    password: "tamraght",
    port: 5432,
    persistent: true,
    autoRehydrateSymlinks: true,
  });

  try {
    await pg.initialise();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/not empty|already/i.test(message)) {
      throw error;
    }
  }
  await pg.start();
  try {
    await pg.createDatabase("tamraght_retreats");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/already exists/i.test(message)) {
      console.warn(message);
    }
  }
  console.info("Embedded Postgres is listening on localhost:5432 (database tamraght_retreats). Keep this process running.");
  await new Promise(() => undefined);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
