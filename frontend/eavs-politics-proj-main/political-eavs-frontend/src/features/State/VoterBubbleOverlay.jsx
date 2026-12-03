// src/features/State/VoterBubbleOverlay.jsx
import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";

const PARTY_COLOR = { R: "#e74c3c", D: "#3498db" };
const RADIUS = 2; // fixed size per spec
const Z_INDEX = 450; // above the overlay pane (400) so bubbles read over the choropleth

export default function VoterBubbleOverlay({ bubbles = [] }) {
	const map = useMap();
	const canvasRef = useRef(null);

	useEffect(() => {
		if (!map) return undefined;

		// Oklahoma has around 105k populated census blocks. One SVG node per block meant
		// 105k DOM elements, and re-projecting all of them on every pan. A single canvas
		// draws the same points, skips anything off-screen, and never touches the DOM.
		const container = map.getContainer();
		const canvas = document.createElement("canvas");
		canvas.style.position = "absolute";
		canvas.style.left = "0";
		canvas.style.top = "0";
		canvas.style.width = "100%";
		canvas.style.height = "100%";
		canvas.style.pointerEvents = "none";
		canvas.style.zIndex = String(Z_INDEX);
		container.appendChild(canvas);
		canvasRef.current = canvas;

		let frame = 0;

		const draw = () => {
			const size = map.getSize();
			const dpr = window.devicePixelRatio || 1;
			const width = Math.round(size.x * dpr);
			const height = Math.round(size.y * dpr);
			if (canvas.width !== width || canvas.height !== height) {
				canvas.width = width;
				canvas.height = height;
			}

			const ctx = canvas.getContext("2d");
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, size.x, size.y);
			ctx.globalAlpha = 0.7;

			for (let i = 0; i < bubbles.length; i += 1) {
				const bubble = bubbles[i];
				if (typeof bubble.lat !== "number" || typeof bubble.lon !== "number") continue;
				const point = map.latLngToContainerPoint([bubble.lat, bubble.lon]);
				if (point.x < -RADIUS || point.y < -RADIUS || point.x > size.x + RADIUS || point.y > size.y + RADIUS) {
					continue;
				}
				ctx.beginPath();
				ctx.arc(point.x, point.y, RADIUS, 0, Math.PI * 2);
				ctx.fillStyle = PARTY_COLOR[bubble.majorityParty] || "#95a5a6";
				ctx.fill();
			}

			ctx.globalAlpha = 1;
		};

		const schedule = () => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(draw);
		};

		draw();
		map.on("move zoom viewreset resize", schedule);

		return () => {
			cancelAnimationFrame(frame);
			map.off("move zoom viewreset resize", schedule);
			canvas.remove();
			canvasRef.current = null;
		};
	}, [map, bubbles]);

	return null;
}
