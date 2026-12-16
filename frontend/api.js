export async function api(path, method = "GET", body) {
  const response = await fetch(path, {
    method,
    headers: {
      Authorization: sessionStorage.token || "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && sessionStorage.token) logout();
    throw Error(result.error);
  }
  return result;
}
export function logout() {
  sessionStorage.clear();
  location.reload();
}
