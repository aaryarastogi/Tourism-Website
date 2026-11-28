const isLocalhost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1");

const backend_url =
  process.env.REACT_APP_BACKEND_URL ||
  (isLocalhost
    ? "http://localhost:8000"
    : "https://tourism-website-backend-p8h2.onrender.com");

export default backend_url;

export const razorkey_id = "rzp_test_RfA1p0DJC2RGk4";
