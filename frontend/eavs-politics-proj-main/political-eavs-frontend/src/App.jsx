import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import SplashPage from "./features/Splash/SplashPage.jsx";
import NotFoundPage from "./features/common/NotFoundPage.jsx";
import { Box, CircularProgress, CssBaseline, ThemeProvider, createTheme } from "@mui/material";

// The state page draws the county layer and the d3 charts, none of which the splash screen needs,
// so it is fetched when a state is opened instead of with the first page.
const StateRoute = lazy(() => import("./features/State/StateRoute.jsx"));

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
							<Suspense
								fallback={
									<Box sx={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
										<CircularProgress />
									</Box>
								}>
								<StateRoute />
							</Suspense>
						}
					/>
					<Route path="*" element={<NotFoundPage />} />
				</Routes>
			</BrowserRouter>
		</ThemeProvider>
	);
}
