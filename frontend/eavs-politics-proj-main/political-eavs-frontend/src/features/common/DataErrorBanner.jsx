import { Alert } from "@mui/material";

// A failed fetch used to leave an empty chart with only a console message, which reads as
// "there is no data" rather than "the data could not be loaded".
export default function DataErrorBanner({ message }) {
	if (!message) return null;

	return (
		<Alert severity="error" variant="outlined" sx={{ mb: 1, flexShrink: 0 }}>
			{message} Check that the API is reachable and the database is loaded.
		</Alert>
	);
}
