import { useEffect, useRef } from "react";
import { Box, Button, Paper, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";

// An unknown URL or state code used to render an empty page with no explanation, which reads as a
// broken app rather than a wrong address.
export default function NotFoundPage({
	title = "Page not found",
	message = "That address does not match a page in this app.",
}) {
	const navigate = useNavigate();
	const headingRef = useRef(null);

	// A single-page app keeps the previous document title, which is the first thing a screen reader
	// announces; the original is restored on the way out so the next page is not labelled this one.
	useEffect(() => {
		const previousTitle = document.title;
		document.title = `${title} · Voter Analysis Project`;
		headingRef.current?.focus();
		return () => {
			document.title = previousTitle;
		};
	}, [title]);

	return (
		<Box
			component="main"
			sx={{
				minHeight: "100vh",
				display: "grid",
				placeItems: "center",
				bgcolor: "background.default",
				p: 2,
			}}>
			<Paper elevation={3} sx={{ p: 4, maxWidth: 520 }}>
				<Typography
					ref={headingRef}
					component="h1"
					variant="h5"
					tabIndex={-1}
					gutterBottom
					sx={{ outline: "none" }}>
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
