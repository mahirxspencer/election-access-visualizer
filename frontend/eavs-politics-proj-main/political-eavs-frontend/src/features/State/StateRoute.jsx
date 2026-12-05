import { useParams } from "react-router-dom";
import { isSupportedStateId } from "../../data/stateFips";
import NotFoundPage from "../common/NotFoundPage";
import StatePage from "./StatePage";

// Validating here rather than inside StatePage means an unknown code never mounts the page, so its
// dozen data effects do not fire for a state that does not exist.
export default function StateRoute() {
	const { id } = useParams();

	if (!isSupportedStateId(id)) {
		return (
			<NotFoundPage
				title={`No state with code "${id}"`}
				message="State pages use the two-digit FIPS code, for example /state/40 for Oklahoma. Pick a state on the map instead."
			/>
		);
	}

	return <StatePage />;
}
