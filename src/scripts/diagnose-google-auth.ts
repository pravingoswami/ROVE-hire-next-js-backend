import { getGoogleMeetDiagnostics } from "../services/google-auth.service";

async function main(): Promise<void> {
  const diagnostics = await getGoogleMeetDiagnostics();
  console.log(JSON.stringify(diagnostics, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
