import {
	Box,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	TablePagination,
	Paper,
	Typography,
} from "@mui/material";
import { useState } from "react";
import usStates from "../../data/us-states.json";

const equipmentCategories = ["DRE no VVPAT", "DRE with VVPAT", "Ballot Marking Device", "Scanner"];

const STATE_NAME_BY_FIPS = new Map(usStates.features.map((f) => [f.id, f.properties.name]));

export default function EquipmentByStateTable({ onSelectState, rowsData = [] }) {
	const [page, setPage] = useState(0);
	const [rowsPerPage, setRowsPerPage] = useState(5);

	// state_fips arrives either numeric ("8") or zero-padded ("08"); GeoJSON ids are always
	// zero-padded, and comparing FIPS as strings ("8" <= "56" is false) dropped every
	// single-digit state. Normalise first, then range-check numerically.
	const normalizeFips = (value) => String(value ?? "").trim().padStart(2, "0");

	const rows = Array.isArray(rowsData)
		? rowsData
				.map((r) => ({ ...r, fips: normalizeFips(r.state_fips) }))
				.filter((r) => {
					const numericFips = Number(r.fips);
					return (
						Number.isInteger(numericFips) &&
						numericFips >= 1 &&
						numericFips <= 56 &&
						r.fips !== "11" && // exclude DC
						STATE_NAME_BY_FIPS.has(r.fips)
					);
				})
				.map((r) => ({
					state: STATE_NAME_BY_FIPS.get(r.fips),
					"DRE no VVPAT": Number(r.dre_no_vvpat_total) || 0,
					"DRE with VVPAT": Number(r.dre_with_vvpat_total) || 0,
					"Ballot Marking Device": Number(r.bmd_total) || 0,
					Scanner: Number(r.scanner_total) || 0,
				}))
		: [];

	return (
		<Paper
			sx={{
				bgcolor: "background.default",
				color: "text.primary",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				overflow: "hidden",
			}}>
			<Typography variant="subtitle1" sx={{ p: 2, pb: 1, fontWeight: 600 }}>
				Voting Equipment by State (2024)
			</Typography>

			{/* Table body scrolls independently */}
			<Box sx={{ flex: 1, overflowY: "auto", overflowX: "auto" }}>
				<TableContainer sx={{ overflow: "visible" }}>
					<Table size="small" stickyHeader>
						<TableHead>
							<TableRow>
								<TableCell align="left">State</TableCell>
								{equipmentCategories.map((c) => (
									<TableCell key={c} align="left">
										{c}
									</TableCell>
								))}
							</TableRow>
						</TableHead>
						<TableBody>
							{rows.length === 0 && (
								<TableRow>
									<TableCell colSpan={1 + equipmentCategories.length}>
										<Box sx={{ py: 3, textAlign: "center", color: "text.secondary" }}>
											<Typography variant="body2">
												No equipment data reported for 2024.
											</Typography>
										</Box>
									</TableCell>
								</TableRow>
							)}
							{rows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((row, i) => (
								<TableRow key={i}>
									<TableCell
										onClick={() => onSelectState(row)}
										sx={{
											cursor: "pointer",
											color: "#2196f3",
											"&:hover": { textDecoration: "underline" },
										}}>
										{row.state}
									</TableCell>
									{equipmentCategories.map((c) => (
										<TableCell key={c} align="right">
											{row[c]}
										</TableCell>
									))}
								</TableRow>
							))}
						</TableBody>
					</Table>
				</TableContainer>
			</Box>

			{/* Pagination anchored at bottom, never scrolls */}
			<Box sx={{ flexShrink: 0 }}>
				<TablePagination
					component="div"
					count={rows.length}
					page={page}
					onPageChange={(_, p) => setPage(p)}
					rowsPerPage={rowsPerPage}
					onRowsPerPageChange={(e) => {
						setRowsPerPage(parseInt(e.target.value, 10));
						setPage(0);
					}}
					rowsPerPageOptions={[3, 5, 10]}
					sx={{ borderTop: "1px solid rgba(255,255,255,0.1)" }}
				/>
			</Box>
		</Paper>
	);
}
