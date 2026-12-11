
import { app } from "./app.js";
import { PORT } from "../config.js";
import { createSQLiteRepository } from "../repositories/sqlite.js";
import { createWaitlistService } from "../services/waitlistService.js";
import { createMaintenanceJob } from "../jobs/maintenance.js";

// Connect the maintenance job to our database and waitlist.
const repository = createSQLiteRepository();
const waitlistService = createWaitlistService();

const maintenanceJob = createMaintenanceJob({
    repository,
    waitlistService,
});

// Run maintenance every minute.
const MAINTENANCE_INTERVAL_MS = 60 * 1000;

function runMaintenance() {
    maintenanceJob.expirePendingBookings().catch(error => {
        console.error("Maintenance job failed:", error);
    });
}

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);

    // Run once when the server starts.
    runMaintenance();

    // Continue running every minute.
    const maintenanceTimer = setInterval(
        runMaintenance,
        MAINTENANCE_INTERVAL_MS
    );

    maintenanceTimer.unref();
});
