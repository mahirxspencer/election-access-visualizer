import { useEffect, useRef } from "react";
import { Box, Dialog, DialogTitle, DialogContent, Typography, IconButton } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import * as d3 from "d3";

const EQUIPMENT_CATEGORIES = [
	"DRE no VVPAT",
	"DRE with VVPAT",
	"Ballot Marking Device",
	"Scanner",
];

function BarChart({ data }) {
	const ref = useRef();
	const wrapperRef = useRef();

	useEffect(() => {
		if (!data.length || !wrapperRef.current) return;
		const svg = d3.select(ref.current);
		svg.selectAll("*").remove();

		const { width, height } = wrapperRef.current.getBoundingClientRect();
		const margin = { top: 20, right: 20, bottom: 60, left: 70 };
		const innerWidth = width - margin.left - margin.right;
		const innerHeight = height - margin.top - margin.bottom;

		const x = d3
			.scaleBand()
			.domain(data.map((d) => d.category))
			.range([0, innerWidth])
			.padding(0.25);
		const y = d3
			.scaleLinear()
			.domain([0, d3.max(data, (d) => d.value)])
			.nice()
			.range([innerHeight, 0]);

		const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

		g.append("g")
			.attr("transform", `translate(0,${innerHeight})`)
			.call(d3.axisBottom(x))
			.selectAll("text")
			.style("fill", "#ddd")
			.style("font-size", "11px")
			.attr("transform", "rotate(-15)")
			.style("text-anchor", "end");

		g.append("g").call(d3.axisLeft(y)).selectAll("text").style("fill", "#ddd").style("font-size", "12px");

		g.selectAll("rect")
			.data(data)
			.enter()
			.append("rect")
			.attr("x", (d) => x(d.category))
			.attr("y", (d) => y(d.value))
			.attr("height", (d) => innerHeight - y(d.value))
			.attr("width", x.bandwidth())
			.attr("fill", "#169618ff");

		svg.append("text")
			.attr("transform", "rotate(-90)")
			.attr("x", -height / 2)
			.attr("y", 16)
			.attr("text-anchor", "middle")
			.style("fill", "#eee")
			.style("font-size", "12px")
			.text("Quantity");
	}, [data]);

	return (
		<Box ref={wrapperRef} sx={{ height: 280, width: "100%" }}>
			<svg ref={ref} style={{ width: "100%", height: "100%" }} />
		</Box>
	);
}

export default function EquipmentByStateModal({ open, stateRow, onClose }) {
	// Rows come from EquipmentByStateTable, which is fed by /api/eavs/equipment/{year}.
	const data = EQUIPMENT_CATEGORIES.map((category) => ({
		category,
		value: Number(stateRow?.[category]) || 0,
	}));

	return (
		<Dialog
			open={open}
			onClose={onClose}
			maxWidth="md"
			fullWidth
			PaperProps={{
				sx: {
					backgroundColor: "#1e1e1e",
					color: "#fff",
					borderRadius: 2,
				},
			}}>
			<DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
				<Typography variant="h6" component="span">
					Voting Equipment By Category — {stateRow?.state ?? ""}
				</Typography>
				<IconButton onClick={onClose} sx={{ color: "#fff" }}>
					<CloseIcon />
				</IconButton>
			</DialogTitle>

			<DialogContent dividers sx={{ backgroundColor: "#242424", p: 3 }}>
				{stateRow ? (
					<BarChart data={data} />
				) : (
					<Typography variant="body2" sx={{ py: 6, textAlign: "center" }}>
						No equipment data for this state.
					</Typography>
				)}
				<Typography variant="caption" sx={{ display: "block", mt: 2, color: "#aaa" }}>
					2024 EAVS statewide equipment totals.
				</Typography>
			</DialogContent>
		</Dialog>
	);
}
