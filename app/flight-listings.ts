export function isFlightListing(link: string) {
  try {
    const { hostname, pathname } = new URL(link);
    return (
      hostname === "flyteam.jp" ||
      hostname.endsWith(".flyteam.jp") ||
      /\/(?:flight[_-]?(?:schedule|status|tracker)|flight[_-]?(?:departures|arrivals))(?:\/|$)/i.test(
        pathname,
      )
    );
  } catch {
    return false;
  }
}
