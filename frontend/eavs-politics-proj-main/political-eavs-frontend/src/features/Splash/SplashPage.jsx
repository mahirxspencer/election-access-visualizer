import { lazy, Suspense, useState, useEffect } from "react";
import { MapContainer, TileLayer, GeoJSON } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useNavigate } from "react-router-dom";
import {
	AppBar,
	Toolbar,
	Typography,
	Box,
	Divider,
	Button,
	MenuItem,
	Select,
	FormControl,
	InputLabel,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import usStates from "../../data/us-states.json";

import EquipmentByStateTable from "./EquipmentByStateTable";
import EquipmentSummaryTable from "./EquipmentSummaryTable";
// The dialog is the only splash consumer of the d3 bar charts, so it is fetched when it opens.
const EquipmentByStateModal = lazy(() => import("./EquipmentByStateModal.jsx"));
import CompareModal from "./CompareModal";
import DataErrorBanner from "../common/DataErrorBanner";
import { markLoadError } from "../common/loadErrors";
import { getVotingEquipmentByState } from "../../api/equipment";
import {
	getCumulativeCompareStateData,
	getEarlyVotingCompareStateData,
	getOptInOutCompareStateData,
	getRegCompareStateData,
} from "../../api/eavsCategories";

// styled red reset button
const ResetButton = styled(Button)(({ theme }) => ({
	backgroundColor: theme.palette.error.main,
	color: "#fff",
	"&:hover": {
		backgroundColor: theme.palette.error.dark,
	},
}));

export default function SplashPage() {
	const navigate = useNavigate();
	const [isEquipmentTable, setIsEquipmentTable] = useState(false); // false = nothing, true = equipment table
	const [isSummary, setSummary] = useState(false); // false = nothing, true = equipment summary table
	const [selectedEquipTableState, setSelectedEquipTableState] = useState(null);
	const [compareMode, setCompareMode] = useState(null);

	// Data state for equipment by state table (GUI-12)
	const [equipmentByStateRows, setEquipmentByStateRows] = useState([]);

	// Data state for compare table (GUI-15/21/22/23)
	const [compareData, setCompareData] = useState(null);

	// A failed fetch used to leave an empty panel, so each source records its own error and
	// the banner reports the first one instead of rendering a blank table.
	const [loadErrors, setLoadErrors] = useState({});
	const dataError = Object.values(loadErrors)[0] || "";

	// fetch equipment by state data (GUI-12) on mount
	useEffect(() => {
		const fetchEquipment = async () => {
			try {
				const data = await getVotingEquipmentByState(2024);
				setEquipmentByStateRows(data.states || []);
				markLoadError(setLoadErrors, "equipment", "");
			} catch (err) {
				console.error("Failed to load GUI-12 equipment data", err);
				markLoadError(setLoadErrors, "equipment", "Equipment by state is unavailable.");
				setEquipmentByStateRows([]);
			}
		};

		fetchEquipment();
	}, []);

	// fetch GUI-15/21/22/23 data when compare mode drop-down is selected
	useEffect(() => {
		if (compareMode === "felony-rights") {
			const fetchGui15 = async () => {
				try {
					const data = await getCumulativeCompareStateData();
					setCompareData(data);
					markLoadError(setLoadErrors, "compare", "");
				} catch (err) {
					console.error("Failed to load GUI-15 data", err);
					markLoadError(setLoadErrors, "compare", "The comparison could not be loaded.");
				}
			};

			fetchGui15();
		} else if (compareMode === "opt-in-out") {
			const fetchGui21 = async () => {
				try {
					const data = await getOptInOutCompareStateData();
					setCompareData(data);
					markLoadError(setLoadErrors, "compare", "");
				} catch (err) {
					console.error("Failed to load GUI-21 data", err);
					markLoadError(setLoadErrors, "compare", "The comparison could not be loaded.");
				}
			};

			fetchGui21();
		} else if (compareMode === "reg-comp") {
			const fetchGui22 = async () => {
				try {
					const data = await getRegCompareStateData();
					setCompareData(data);
					markLoadError(setLoadErrors, "compare", "");
				} catch (err) {
					console.error("Failed to load GUI-22 data", err);
					markLoadError(setLoadErrors, "compare", "The comparison could not be loaded.");
				}
			};

			fetchGui22();
		} else if (compareMode === "early-voting") {
			const fetchGui23 = async () => {
				try {
					const data = await getEarlyVotingCompareStateData();
					setCompareData(data);
					markLoadError(setLoadErrors, "compare", "");
				} catch (err) {
					console.error("Failed to load GUI-23 data", err);
					markLoadError(setLoadErrors, "compare", "The comparison could not be loaded.");
				}
			};

			fetchGui23();
		}
	}, [compareMode]);

	const onEachState = (feature, layer) => {
		layer.on({
			click: () => {
				const stateId = feature.id;
				navigate(`/state/${stateId}`);
			},
		});
	};

	const togglePanel = (panel) => {
		if (panel === "byState") setIsEquipmentTable((prev) => !prev);
		if (panel === "summary") setSummary((prev) => !prev);
	};

	const defaultStyle = (feature) => {
		const abbr = feature.id;
		if (["08", "10", "40", "45"].includes(abbr)) {
			return {
				fillColor: "#2c6e2cff",
				weight: 3,
				color: "#340f64ff",
				fillOpacity: 0.6,
			};
		}
		return {
			fillColor: "transparent",
			weight: 1,
			color: "#000000ff",
			fillOpacity: 0,
		};
	};

	return (
		<Box sx={{ height: "100vh", width: "100vw", display: "flex", flexDirection: "column" }}>
			{/* Header */}
			<AppBar position="static" sx={{ flexShrink: 0 }}>
				<Toolbar sx={{ minHeight: 64, overflow: "hidden" }}>
					<Typography variant="h6" sx={{ flexGrow: 1 }}>
						Voter Analysis Project
					</Typography>

					{/* Toggle button: switch UC-12 table on/off */}
					<Button
						variant={"outlined"}
						color="inherit"
						sx={{ mr: 2 }}
						onClick={() => {
							togglePanel("byState");
						}}>
						{isEquipmentTable ? "Hide Table" : "View 2024 Equipment by State"}
					</Button>

					{/* Toggle button: switch UC-13 summary table on/off */}
					<Button
						variant={"outlined"}
						color="inherit"
						sx={{ mr: 2 }}
						onClick={() => {
							togglePanel("summary");
						}}>
						{isSummary ? "Hide Summary" : "View 2024 US Equipment Summary"}
					</Button>

					{/* Dropdown for Compare tables */}
					<FormControl size="small" sx={{ mr: 2, minWidth: 200 }}>
						<InputLabel sx={{ color: "#fff" }}>COMPARE:</InputLabel>
						<Select
							value={compareMode || ""}
							label="Compare"
							onChange={(e) => setCompareMode(e.target.value)}
							sx={{
								color: "#fff",
								"& .MuiOutlinedInput-notchedOutline": { borderColor: "white" },
								"&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "white" },
								"& .MuiSvgIcon-root": { color: "white" },
							}}>
							<MenuItem value="felony-rights">Republican vs Democratic State</MenuItem> {/* GUI-15 */}
							<MenuItem value="opt-in-out">Opt-In vs Opt-Out Voter Registration</MenuItem> {/* GUI-21 */}
							<MenuItem value="reg-comp">Republican vs Democratic Voter Registration</MenuItem>{" "}
							{/* GUI-22 */}
							<MenuItem value="early-voting">Republican vs Democratic Early Voting</MenuItem>{" "}
							{/* GUI-23 */}
						</Select>
					</FormControl>

					<ResetButton
						variant="contained"
						onClick={() => {
							window.location.href = "/";
						}}>
						Reset
					</ResetButton>
				</Toolbar>
			</AppBar>

			{/* Main body */}
			<Box sx={{ flex: 1, display: "flex", overflow: "hidden" }}>
				{/* Sidebar (equipment state table, equipment state summary, etc) */}
				<Box
					sx={{
						width: "30%",
						height: "100%",
						bgcolor: "background.paper",
						p: 2,
						overflow: "hidden",
						display: "flex",
						flexDirection: "column",
					}}>
					<Typography variant="subtitle1">Filters</Typography>
					<Divider />
					<DataErrorBanner message={dataError} />
					{/* Stack panels — equal width and height when both active */}
					{(isEquipmentTable || isSummary) && (
						<Box
							sx={{
								display: "flex",
								flexDirection: "column",
								flex: 1,
								overflow: "hidden",
								gap: 1,
							}}>
							{["byState", "summary"].map((panel) => {
								const equalHeight = `50%`;

								if (panel === "byState" && isEquipmentTable)
									return (
										<Box
											key="byState"
											sx={{
												flex: `0 0 ${equalHeight}`,
												display: "flex",
												flexDirection: "column",
											}}>
											<EquipmentByStateTable
												rowsData={equipmentByStateRows}
												onSelectState={(row) => setSelectedEquipTableState(row)}
											/>
										</Box>
									);

								if (panel === "summary" && isSummary)
									return (
										<Box
											key="summary"
											sx={{
												flex: `0 0 ${equalHeight}`,
												display: "flex",
												flexDirection: "column",
											}}>
											<EquipmentSummaryTable rowsData={equipmentByStateRows} />
										</Box>
									);

								return null;
							})}
						</Box>
					)}

					{!isEquipmentTable && !isSummary && (
						<Typography variant="body2" sx={{ mt: 2, color: "text.secondary" }}>
							Use the buttons above to toggle data panels.
						</Typography>
					)}
				</Box>

				{/* Map */}
				<Box sx={{ flex: 1, height: "100%" }}>
					<MapContainer center={[37.8, -96]} zoom={5} style={{ height: "100%", width: "100%" }}>
						<TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

						<GeoJSON data={usStates} style={defaultStyle} onEachFeature={onEachState} />
					</MapContainer>
				</Box>

				{selectedEquipTableState && (
					<Suspense fallback={null}>
						<EquipmentByStateModal
							open
							stateRow={selectedEquipTableState}
							onClose={() => setSelectedEquipTableState(null)}
						/>
					</Suspense>
				)}

				<CompareModal
					open={!!compareMode}
					mode={compareMode}
					compareData={compareData}
					onClose={() => setCompareMode(null)}
				/>
			</Box>
		</Box>
	);
}
