import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

// Azure App Service sets these env vars; locally they are absent.
const isAzure = Boolean(
    process.env.WEBSITE_SITE_NAME ||
        process.env.WEBSITE_INSTANCE_ID ||
        process.env.WEBSITE_HOSTNAME,
);

if (isAzure) {
    const nextDir = join(process.cwd(), '.next');
    if (!existsSync(nextDir)) {
        console.error(
            'ERROR: .next folder is missing on Azure. The app must be built in CI before deploy.',
        );
        process.exit(1);
    }
    console.log('Azure detected — starting pre-built app (next start)');
    execSync('next start', { stdio: 'inherit' });
} else {
    console.log('Local environment — building then starting');
    execSync('next build && next start', { stdio: 'inherit' });
}
