import { callDemoGraphQL } from './demoBackend';

const API_URL =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:4000/`;

export const IS_DEMO_MODE =
  import.meta.env.VITE_DEMO_MODE === 'true' ||
  (!import.meta.env.VITE_API_URL &&
    typeof window !== 'undefined' &&
    window.location.hostname.endsWith('.github.io'));

export async function callGraphQL(query, variables = {}) {
  if (IS_DEMO_MODE) {
    return callDemoGraphQL(query, variables);
  }

  const token = sessionStorage.getItem('token');

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: token ? `Bearer ${token}` : '',
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = await res.json();
  if (json.errors) {
    throw new Error(json.errors[0].message);
  }
  return json.data;
}
