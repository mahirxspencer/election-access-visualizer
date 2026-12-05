import { BrowserRouter, Routes, Route } from "react-router-dom";
import SplashPage from "./features/Splash/SplashPage.jsx";
import StateRoute from "./features/State/StateRoute.jsx";
import NotFoundPage from "./features/common/NotFoundPage.jsx";
import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";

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
					<Route path="/state/:id" element={<StateRoute />} />
					<Route path="*" element={<NotFoundPage />} />
				</Routes>
			</BrowserRouter>
		</ThemeProvider>
	);
}
