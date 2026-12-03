// EquipmentTable.jsx
import { useState } from "react";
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

const AVAILABILITY_COLS = [
	{ key: "dreNoVvpat", label: "DRE no VVPAT" },
	{ key: "dreWithVvpat", label: "DRE with VVPAT" },
	{ key: "bmd", label: "Ballot Marking Device" },
	{ key: "scanner", label: "Scanner" },
];

// Rows come from /api/eavs/equipment/{stateFips}/{year}.
export default function EquipmentTable({ rowsData = [] }) {
	const [page, setPage] = useState(0);
	const [rpp, setRpp] = useState(10);

	return (
		<Paper sx={{ height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
			<Typography variant="subtitle1" sx={{ p: 2, pb: 0 }}>
				Voting Equipment by Jurisdiction (2024)
			</Typography>
			<Typography variant="caption" sx={{ px: 2, color: "text.secondary" }}>
				Equipment availability reported per jurisdiction in the EAVS dataset.
			</Typography>

			<TableContainer sx={{ flex: 1, overflow: "auto" }}>
				<Table size="small" stickyHeader>
					<TableHead>
						<TableRow>
							<TableCell>Jurisdiction</TableCell>
							<TableCell>County FIPS</TableCell>
							{AVAILABILITY_COLS.map((c) => (
								<TableCell key={c.key} align="center">
									{c.label}
								</TableCell>
							))}
						</TableRow>
					</TableHead>
					<TableBody>
						{rowsData.length === 0 ? (
							<TableRow>
								<TableCell colSpan={2 + AVAILABILITY_COLS.length}>
									<Box sx={{ py: 3, textAlign: "center", color: "text.secondary" }}>
										<Typography variant="body2">No equipment data for this state.</Typography>
									</Box>
								</TableCell>
							</TableRow>
						) : (
							rowsData.slice(page * rpp, page * rpp + rpp).map((row, i) => (
								<TableRow key={`${row.county_fips ?? "unit"}-${i}`}>
									<TableCell>{row.juris_name || "—"}</TableCell>
									<TableCell>{row.county_fips || "—"}</TableCell>
									{AVAILABILITY_COLS.map((c) => (
										<TableCell key={c.key} align="center">
											{row[c.key] ? "Yes" : "No"}
										</TableCell>
									))}
								</TableRow>
							))
						)}
					</TableBody>
				</Table>
			</TableContainer>

			<TablePagination
				component="div"
				count={rowsData.length}
				page={page}
				onPageChange={(_, p) => setPage(p)}
				rowsPerPage={rpp}
				onRowsPerPageChange={(e) => {
					setRpp(parseInt(e.target.value, 10));
					setPage(0);
				}}
				rowsPerPageOptions={[10, 25, 50]}
			/>
		</Paper>
	);
}
