import {
	Box,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	Paper,
	Typography,
} from "@mui/material";

const CATEGORIES = [
	{ key: "dre_no_vvpat_total", label: "DRE no VVPAT" },
	{ key: "dre_with_vvpat_total", label: "DRE with VVPAT" },
	{ key: "bmd_total", label: "Ballot Marking Device" },
	{ key: "scanner_total", label: "Scanner" },
];

// National totals derived from /api/eavs/equipment/{year} (one row per reporting state).
export default function EquipmentSummaryTable({ rowsData = [] }) {
	const rows = CATEGORIES.map(({ key, label }) => ({
		label,
		quantity: rowsData.reduce((sum, r) => sum + (Number(r[key]) || 0), 0),
	}));
	const total = rows.reduce((sum, r) => sum + r.quantity, 0);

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
				U.S. Voting Equipment Summary (2024)
			</Typography>

			{rowsData.length === 0 ? (
				<Box sx={{ p: 2 }}>
					<Typography variant="body2" sx={{ color: "text.secondary" }}>
						No equipment totals available.
					</Typography>
				</Box>
			) : (
				<TableContainer sx={{ flex: 1, overflow: "auto" }}>
					<Table size="small" stickyHeader>
						<TableHead>
							<TableRow>
								<TableCell>Equipment Type</TableCell>
								<TableCell align="right">Quantity</TableCell>
								<TableCell align="right">Share</TableCell>
							</TableRow>
						</TableHead>
						<TableBody>
							{rows.map((r) => (
								<TableRow key={r.label}>
									<TableCell>{r.label}</TableCell>
									<TableCell align="right">{r.quantity.toLocaleString()}</TableCell>
									<TableCell align="right">
										{total > 0 ? `${((r.quantity / total) * 100).toFixed(1)}%` : "—"}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</TableContainer>
			)}

			<Typography variant="caption" sx={{ p: 2, color: "text.secondary" }}>
				Sum of statewide EAVS 2024 totals across {rowsData.length} reporting states.
			</Typography>
		</Paper>
	);
}
