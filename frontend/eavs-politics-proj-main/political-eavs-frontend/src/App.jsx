import { Component, lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, useParams } from "react-router-dom";
import SplashPage from "./features/Splash/SplashPage.jsx";
import NotFoundPage from "./features/common/NotFoundPage.jsx";
import { isSupportedStateId } from "./data/stateFips.js";
import { Box, CircularProgress, CssBaseline, ThemeProvider, createTheme } from "@mui/material";

// The state page draws the county layer and the d3 charts, none of which the splash screen needs,
// so it is fetched when a state is opened instead of with the first page.
const StatePage = lazy(() => import("./features/State/StatePage.jsx"));

const theme = createTheme({
	palette: {
		mode: "dark",
		primary: { main: "#1976d2" },
		background: { default: "#10131f", paper: "#171a2a" },
	},
	typography: {
		fontFamily: "sans-serif",
	},
});

function LoadingScreen() {
	return (
		<Box sx={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
			<CircularProgress />
		</Box>
	);
}

// Validating here, outside the lazy chunk, means an unknown code never downloads the state page and
// never mounts it, so its dozen data effects cannot fire for a state that does not exist.
function StateRoute() {
	const { id } = useParams();

	if (!isSupportedStateId(id)) {
		return (
			<NotFoundPage
				title={`No state with code "${id}"`}
				message="State pages use the two-digit FIPS code, for example /state/40 for Oklahoma. Pick a state on the map instead."
			/>
		);
	}

	return (
		<Suspense fallback={<LoadingScreen />}>
			<StatePage />
		</Suspense>
	);
}

// A failed chunk request rejects the lazy import, and without a boundary React unmounts the
// whole tree, which is the blank page this app is not supposed to show.
class RouteErrorBoundary extends Component {
	state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	render() {
		if (this.state.failed) {
			return (
				<NotFoundPage
					title="This page did not load"
					message="Its code could not be downloaded. Check the connection and open the page again from the map."
				/>
			);
		}
		return this.props.children;
	}
}

export default function App() {
	return (
		<ThemeProvider theme={theme}>
			<CssBaseline />
			<BrowserRouter>
				<Routes>
					<Route path="/" element={<SplashPage />} />
					<Route
						path="/state/:id"
						element={
							<RouteErrorBoundary>
								<StateRoute />
							</RouteErrorBoundary>
						}
					/>
					<Route path="*" element={<NotFoundPage />} />
				</Routes>
			</BrowserRouter>
		</ThemeProvider>
	);
}
