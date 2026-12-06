import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
	AppBar,
	Toolbar,
	Typography,
	Box,
	Paper,
	Button,
	FormControl,
	FormControlLabel,
	Switch,
	InputLabel,
	Select,
	MenuItem,
	Tabs,
	Tab,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import "leaflet/dist/leaflet.css";

import usStates from "../../data/us-states.json";
import { FIPS_TO_ABBR } from "../../data/stateFips";
import StateMap from "./StateMap";
import { isStatewideOnly, rowsForState } from "./stateRows";
import CategoryBarChart from "./CategoryBarChart";
import CategoryTable from "./CategoryTable";
import EquipmentTable from "./EquipmentTable";
import {
	getMailRejectSummaryandRegionsList,
	getActiveVoterSummaryandRegionsList,
	getPollbookDeletionSummaryandRegionsList,
	getProvBallotSummaryandRegionsList,
} from "../../api/eavsCategories";
import { getOklahomaVoterRegBubbles, getOklahomaVoterRegByCounty } from "../../api/voters";
import VoterRegistrationTable from "./VoterRegistrationTable";
import { getCvapScoreForState } from "../../api/cvap";
import { getEquipmentQualityVsRejects, getVotingEquipmentByCounty } from "../../api/equipment";
import EquipmentQualityBubbleModal from "./EquipmentQualityBubbleModal";
import RegisteredVotersModal from "./RegisteredVotersModal";
import DataErrorBanner from "../common/DataErrorBanner";
import { markLoadError } from "../common/loadErrors";

// The CVAP comparison stays limited to the two states that actually carry CVAP rows, because
// drawing an empty comparison would be misleading.
const POLITICAL_PARTY_DETAILED = ["DE", "SC"];

// Alaska and Puerto Rico are published as one statewide row rather than county rows, so their
// county geometry is never drawn and is not worth downloading: the pane explains it instead.
const STATEWIDE_ONLY_STATES = ["02", "72"];
const TAB_LABELS = {
	provisional: "Provisional Data",
	active: "Active Voters",
	deletions: "Pollbook Deletions",
	mail_rejects: "Mail Ballot Rejections",
};

// styled red reset button
const ResetButton = styled(Button)(({ theme }) => ({
	backgroundColor: theme.palette.error.main,
	color: "#fff",
	"&:hover": {
		backgroundColor: theme.palette.error.dark,
	},
}));

export default function StatePage() {
	const { id } = useParams(); // e.g., "08" for CO
	const navigate = useNavigate();

	const stateFeature = usStates.features.find((f) => f.id === id);
	const isPoliticalPartyDetailed = POLITICAL_PARTY_DETAILED.includes(FIPS_TO_ABBR[id]);

	// The county geometry is split per state, so a state page fetches only the counties it draws
	// instead of the 2.5 MB national layer, and only for jurisdictions that have a map at all.
	// The geometry belongs to the state it was fetched for: while the next state loads, the previous
	// state's counties must not be drawn under the new one, and a failure must not follow the reader.
	const [countyData, setCountyData] = useState({ stateId: null, features: [], failed: false });
	const countyFeatures = countyData.stateId === id ? countyData.features : [];
	// A failed download leaves the counties undrawable, which the map pane says in place of the map
	// rather than drawing a lone state outline with no explanation.
	const countyFailed = countyData.stateId === id && countyData.failed;
	useEffect(() => {
		if (!stateFeature || STATEWIDE_ONLY_STATES.includes(id)) return undefined;
		let active = true;
		fetch(`${import.meta.env.BASE_URL}county/${id}.json`)
			.then((response) => {
				if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
				return response.json();
			})
			.then((collection) => {
				if (!active) return;
				setCountyData({ stateId: id, features: collection.features ?? [], failed: false });
			})
			.catch((err) => {
				console.error("Failed to load county boundaries:", err);
				if (!active) return;
				setCountyData({ stateId: id, features: [], failed: true });
			});
		return () => {
			active = false;
		};
	}, [id, stateFeature]);

	// Header controls
	const [category, setCategory] = useState("provisional"); // drives choropleth type later
	const [equipOverlay, setEquipOverlay] = useState("none"); // "none" | "type"
	const [tab, setTab] = useState("provisional"); // right-column tabs
	const [showBubbles, setShowBubbles] = useState(false);

	// A failed fetch leaves an empty panel, so every source records its own error and the
	// banner reports the first one instead of showing a blank chart with no explanation.
	const [loadErrors, setLoadErrors] = useState({});
	const dataError = Object.values(loadErrors)[0] || "";

	// Errors belong to the state that produced them, so they are dropped when the state changes.
	useEffect(() => {
		setLoadErrors({});
	}, [id]);

	// Data states for barchart / table / choropleth
	const [categorySummary, setCategorySummary] = useState(null); // GUI-3 data for chart
	const [categoryRegions, setCategoryRegions] = useState([]); // GUI-4 data for table
	const [categoryTotal, setCategoryTotal] = useState(null); // GUI-5 total for choropleth

	// GUI-17 voter registration (OK only)
	const [voterRegData, setVoterRegData] = useState([]);

	// GUI-2 CVAP Score (SC and DE only)
	const [cvapPct, setCvapPct] = useState(null);

	// GUI-10 voting equipment by county
	const [equipmentByCounty, setEquipmentByCounty] = useState([]);

	// GUI-25 equipment quality vs rejects bubble chart
	const [showEquipBubble, setShowEquipBubble] = useState(false);
	const [equipBubbleData, setEquipBubbleData] = useState([]);

	// GUI-18 registered voters (OK only)
	const [voterBubbleData, setVoterBubbleData] = useState([]);

	// GUI-19 registered voters by county
	const [selectedCounty, setSelectedCounty] = useState(null); // string | null
	const [showRegisteredVoters, setShowRegisteredVoters] = useState(false);

	// Helper for GUI-25 bubble chart
	const handleShowEquipBubble = async () => {
		try {
			const data = await getEquipmentQualityVsRejects(id, 2024);
			setEquipBubbleData(data || []);
			setShowEquipBubble(true);
			markLoadError(setLoadErrors, "equipBubble", "");
		} catch (err) {
			console.error("Failed to load equipment quality vs rejects:", err);
			markLoadError(setLoadErrors, "equipBubble", "Equipment quality data is unavailable.");
		}
	};

	// fetch CVAP % on mount if political party detailed
	useEffect(() => {
		if (!isPoliticalPartyDetailed) {
			setCvapPct(null);
			return;
		}

		const fetchCvap = async () => {
			try {
				const data = await getCvapScoreForState(id);

				// Defensive parsing
				const pct = typeof data?.cvapEligiblePct === "number" ? data.cvapEligiblePct.toFixed(1) : null;

				setCvapPct(pct);
				markLoadError(setLoadErrors, "cvap", "");
			} catch (err) {
				console.error("Failed to load CVAP score:", err);
				markLoadError(setLoadErrors, "cvap", "CVAP data is unavailable.");
				setCvapPct(null);
			}
		};

		fetchCvap();
	}, [id, isPoliticalPartyDetailed]);

	// fetch categorical data based on drop-down selection (GUI 3-5/7-9)
	useEffect(() => {
		// The new category has its own columns, so the previous category's rows must not be
		// rendered under them while the request is in flight: they lack these fields and show NaN.
		setCategorySummary(null);
		setCategoryRegions([]);
		setCategoryTotal(null);

		// A response that lands after the category or state changed belongs to a view that is
		// gone, so it must not overwrite the current one with another category's rows.
		let active = true;

		const fetchCategoryData = async () => {
			try {
				let data;

				switch (category) {
					case "provisional":
						data = await getProvBallotSummaryandRegionsList(id, 2024);
						break;

					case "active":
						data = await getActiveVoterSummaryandRegionsList(id, 2024);
						break;

					case "deletions":
						data = await getPollbookDeletionSummaryandRegionsList(id, 2024);
						break;

					case "mail_rejects":
						data = await getMailRejectSummaryandRegionsList(id, 2024);
						break;

					default:
						return;
				}

				if (!active) return;

				if (data) {
					setCategorySummary(data.summary || {});
					setCategoryRegions(data.counties || []);
					setCategoryTotal(data.counties || null);
					markLoadError(setLoadErrors, "category", "");
				}
			} catch (err) {
				console.error(`Failed to load ${category} data:`, err);
				if (!active) return;
				markLoadError(setLoadErrors, "category", "Category data is unavailable.");
				setCategorySummary({});
				setCategoryRegions([]);
				setCategoryTotal(null);
			}
		};

		fetchCategoryData();

		return () => {
			active = false;
		};
	}, [id, category]);

	// fetch equipment by county data for the detailed states (GUI-6 table and GUI-10 overlay)
	useEffect(() => {
		if (equipOverlay === "none" && tab !== "equipment") {
			setEquipmentByCounty([]);
			return;
		}

		const fetchEquipment = async () => {
			try {
				const data = await getVotingEquipmentByCounty(id, 2024);
				setEquipmentByCounty(Array.isArray(data) ? data : []);
				markLoadError(setLoadErrors, "equipment", "");
			} catch (err) {
				console.error("Failed to load voting equipment data:", err);
				markLoadError(setLoadErrors, "equipment", "Voting equipment data is unavailable.");
				setEquipmentByCounty([]);
			}
		};

		fetchEquipment();
	}, [id, equipOverlay, tab]);

	// fetch voter registration data for OK only (GUI-17)
	useEffect(() => {
		if (id !== "40") return; // OK only

		const fetchVoterRegData = async () => {
			try {
				const data = await getOklahomaVoterRegByCounty();
				setVoterRegData(data || []);
				markLoadError(setLoadErrors, "voterReg", "");
			} catch (err) {
				console.error("Failed to load voter registration data:", err);
				markLoadError(setLoadErrors, "voterReg", "Voter registration data is unavailable.");
				setVoterRegData([]);
			}
		};

		fetchVoterRegData();
	}, [id]);

	// fetch voter bubble data for OK only (GUI-18)
	useEffect(() => {
		if (id !== "40") return; // OK only

		if (!showBubbles) return; // fetch only when needed

		const fetchBubbleData = async () => {
			try {
				const data = await getOklahomaVoterRegBubbles();
				setVoterBubbleData(Array.isArray(data) ? data : []);
				markLoadError(setLoadErrors, "bubbles", "");
			} catch (err) {
				console.error("Failed to load voter bubble data:", err);
				markLoadError(setLoadErrors, "bubbles", "Voter registration bubbles are unavailable.");
				setVoterBubbleData([]);
			}
		};

		fetchBubbleData();
	}, [id, showBubbles]);

	// ---- Map mode resolution (EAVS vs Voter Registration) ----
	const mapDataCategory = id === "40" && tab === "voter_reg" ? "voter_reg" : category;

	const mapChoroplethData = id === "40" && tab === "voter_reg" ? voterRegData : categoryTotal;

	// Alaska, Puerto Rico and the territories are published as one statewide row whose GEOID ends
	// in "000" instead of county rows. Drawing that on a county map fills every county with zero,
	// which asserts a number the data does not contain.
	// Only rows that belong to this state may decide anything, or fill anything: after a state change
	// the previous state's rows are still in memory for a render.
	const choroplethRows = rowsForState(mapChoroplethData, id);
	const rowsAreStatewideOnly = isStatewideOnly(choroplethRows);

	return (
		<Box sx={{ height: "100vh", width: "100vw", display: "flex", flexDirection: "column" }}>
			{/* Header */}
			<AppBar position="static">
				<Toolbar sx={{ gap: 2 }}>
					<Button variant={"outlined"} color="inherit" onClick={() => navigate("/")}>
						← Splash Page
					</Button>

					<Typography variant="h6" sx={{ flexGrow: 1 }}>
						{stateFeature ? stateFeature.properties.name : id} — Display State
					</Typography>

					{/* Toggle button: switch GUI-25 bubble chart on/off */}
					<Button variant={"outlined"} color="inherit" sx={{ mr: 2 }} onClick={handleShowEquipBubble}>
						{showEquipBubble
							? "Hide Equipment Quality vs Rejected Ballots Bubble"
							: "Show Equipment Quality vs Rejected Ballots Bubble"}
					</Button>

					{/*UC-18 Bubble Chart Display*/}
					{id === "40" && (
						<FormControlLabel
							control={
								<Switch
									checked={showBubbles}
									onChange={() => setShowBubbles(!showBubbles)}
									color="primary"
								/>
							}
							label="Show Voter Registration Bubbles"
						/>
					)}

					{/* EAVS Category */}
					<FormControl sx={{ minWidth: 220 }} size="small" variant="outlined">
						<InputLabel id="eavs-label">2024 EAVS Category</InputLabel>
						<Select
							labelId="eavs-label"
							value={category}
							label="2024 EAVS Category"
							onChange={(e) => setCategory(e.target.value)}>
							<MenuItem value="provisional">Provisional Ballots</MenuItem>
							<MenuItem value="active">Active Voters</MenuItem>
							<MenuItem value="deletions">Pollbook Deletions</MenuItem>
							<MenuItem value="mail_rejects">Mail Ballot Rejections</MenuItem>
						</Select>
					</FormControl>

					{/* Voting Equipment Overlay (UC-10) */}
					<FormControl sx={{ minWidth: 160 }} size="small" variant="outlined">
						<InputLabel id="equip-label">Equipment Overlay</InputLabel>
						<Select
							labelId="equip-label"
							value={equipOverlay}
							label="Equipment Overlay"
							onChange={(e) => setEquipOverlay(e.target.value)}>
							<MenuItem value="none">None</MenuItem>
							<MenuItem value="type">Type</MenuItem>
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

			{/* Body */}
			<Box sx={{ flex: 1, display: "flex", overflow: "hidden" }}>
				{/* Left column: single map component that changes mode */}
				<Box sx={{ flex: 1, p: 1 }}>
					<Paper sx={{ height: "100%", overflow: "hidden" }}>
						{stateFeature && !rowsAreStatewideOnly && !countyFailed ? (
							<StateMap
								stateFeature={stateFeature}
								stateFips={id}
								dataCategory={mapDataCategory}
								equipmentMode={equipOverlay}
								equipmentByCounty={equipmentByCounty}
								choroplethTotal={mapChoroplethData}
								countyFeatures={countyFeatures}
								showBubbles={showBubbles}
								voterBubbleData={voterBubbleData}
								onCountyClick={(countyName) => {
									if (id !== "40") return; // OK only
									setSelectedCounty(countyName);
									setShowRegisteredVoters(true);
															}}
						/>
						) : (
							<Box sx={{ p: 3 }}>
								<Typography component="h2" variant="h6" gutterBottom>
									{countyFailed ? "County map unavailable" : "No county-level data for this jurisdiction"}
								</Typography>
								<Typography variant="body2" color="text.secondary">
									{!stateFeature
										? "The EAVS extract carries this jurisdiction as a single statewide row and the county boundaries in this app do not include it, so no map is drawn. The statewide figures in the tables are unaffected."
										: countyFailed
											? "The county boundaries for this state could not be downloaded, so the counties are not drawn. The statewide figures in the tables are unaffected."
											: "The EAVS extract publishes this state as one statewide row rather than county rows, so a county map would show zeros. The statewide figures in the tables are unaffected."}
								</Typography>
							</Box>
						)}
					</Paper>
				</Box>

				{/* Right column */}
				<Box sx={{ flex: 1, p: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
					<DataErrorBanner message={dataError} />
					{/* GUI-2 CVAP % (political party detailed only) */}
					{isPoliticalPartyDetailed && (
						<Paper sx={{ p: 2, mb: 1, display: "flex", flexDirection: "row", justifyContent: "space-around" }}>
							<Typography variant="body2">
								% CVAP Eligible to Vote: <strong>{cvapPct !== null ? `${cvapPct}%` : "—"}</strong>
							</Typography>
						</Paper>
					)}
					{/* Tabs for right column (avoid crowding) */}
					<Paper sx={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
						<Box sx={{ borderBottom: 1, borderColor: "divider" }}>
							<Tabs
								value={tab}
								onChange={(_, v) => setTab(v)}
								textColor="inherit"
								indicatorColor="secondary"
								variant="scrollable"
								scrollButtons="auto">
								<Tab value="provisional" label={TAB_LABELS[category] || "Provisional Data"} />
								<Tab value="equipment" label="Equipment Summary" />
								{id === "40" && <Tab value="voter_reg" label="Voter Registration" />}
							</Tabs>
						</Box>

						{/* Tab panels */}
						<Box
							sx={{
								flex: 1,
								display: tab === "provisional" ? "flex" : "none",
								flexDirection: "column",
								overflow: "hidden",
								p: 1,
								gap: 1,
							}}>
							<Paper sx={{ flex: 1.65, p: 2, minHeight: 0, overflow: "hidden" }}>
								<Typography variant="subtitle1">
									{category === "provisional"
										? "Provisional Ballots — Bar Chart"
										: category === "active"
										? "Active Voters — Bar Chart"
										: category === "deletions"
										? "Pollbook Deletions — Bar Chart"
										: "Mail Ballot Rejections — Bar Chart"}
								</Typography>
								<CategoryBarChart category={category} data={categorySummary} />
							</Paper>
							<Paper
								sx={{
									flex: 1,
									p: 2,
									minHeight: 0,
									overflow: "auto",
									display: "flex",
									flexDirection: "column",
								}}>
								<Typography variant="subtitle1" sx={{ mb: 1 }}>
									{category === "provisional"
										? "Provisional Ballots by Region"
										: category === "active"
										? "Active Voter Summary by Region"
										: category === "deletions"
										? "Pollbook Deletions by Region"
										: "Mail Ballot Rejections by Region"}
								</Typography>
								<CategoryTable
									category={category}
									isPolitical={isPoliticalPartyDetailed}
									rowsData={categoryRegions}
								/>
							</Paper>
						</Box>

						{/* GUI-6 Voting Equipment Table Tab */}
						<Box
							sx={{
								flex: 1,
								display: tab === "equipment" ? "flex" : "none",
								flexDirection: "column",
								overflow: "hidden",
								p: 1,
							}}>
							<EquipmentTable rowsData={equipmentByCounty} />
						</Box>

						{/* GUI-17 Voter Registration Table Tab */}
						<Box
							sx={{
								flex: 1,
								display: tab === "voter_reg" ? "flex" : "none",
								flexDirection: "column",
								overflow: "hidden",
								p: 1,
							}}>
							<VoterRegistrationTable rowsData={voterRegData} />
						</Box>
					</Paper>
				</Box>

				{showEquipBubble && (
					<EquipmentQualityBubbleModal
						open={showEquipBubble}
						onClose={() => setShowEquipBubble(false)}
						data={equipBubbleData}
					/>
				)}

				{id === "40" && (
					<RegisteredVotersModal
						open={showRegisteredVoters}
						countyName={selectedCounty}
						onClose={() => {
							setShowRegisteredVoters(false);
							setSelectedCounty(null);
						}}
					/>
				)}
			</Box>
		</Box>
	);
}
