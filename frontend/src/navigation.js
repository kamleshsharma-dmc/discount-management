export function handleRouteClick(event) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }

  const destination = event.currentTarget.getAttribute("href");
  if (!destination || !destination.startsWith("/")) return;

  event.preventDefault();
  if (`${window.location.pathname}${window.location.search}` === destination) return;

  window.history.pushState(null, "", destination);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
