import { Box, Button, Paper, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";

// An unknown URL or state code used to render an empty page with no explanation, which reads as a
// broken app rather than a wrong address.
export default function NotFoundPage({
	title = "Page not found",
	message = "That address does not match a page in this app.",
}) {
	const navigate = useNavigate();

	return (
		<Box
			sx={{
				minHeight: "100vh",
				display: "grid",
				placeItems: "center",
				bgcolor: "background.default",
				p: 2,
			}}>
			<Paper elevation={3} sx={{ p: 4, maxWidth: 520 }}>
				<Typography variant="h5" gutterBottom>
					{title}
				</Typography>
				<Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
					{message}
				</Typography>
				<Button variant="contained" onClick={() => navigate("/")}>
					Back to the map
				</Button>
			</Paper>
		</Box>
	);
}
