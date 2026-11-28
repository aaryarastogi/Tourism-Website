import backend_url from "../config";

export const deleteExpiredToken=()=>{ 
    const token = localStorage.getItem('token'); 
    if (token) { 
      const { exp } = JSON.parse(atob(token.split('.')[1])); 
      const expirationTime = new Date(exp * 1000); 
      if (expirationTime < new Date()) { 
        localStorage.removeItem('token'); 
      } 
    } 
  }

/**
 * Authenticates a user with a Google OAuth credential and redirects on success.
 */
export const authenticateWithGoogle = async ({
  credentialResponse,
  navigate,
  setLoading,
  isLoading,
}) => {
  if (isLoading) return;

  const { credential } = credentialResponse || {};
  if (!credential) {
    console.error("Google credential missing");
    return;
  }

  let isSuccess = false;
  setLoading(true);
  try {
    const res = await fetch(`${backend_url}/api/authenticate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${credential}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ token: credential }),
    });

    const data = await res.json();
    if (data.success) {
      isSuccess = true;
      localStorage.setItem("token", data.token);
      localStorage.setItem("login", true);
      navigate("/", { state: { id: data.user.username, login: true } });
      window.location.reload();
    } else {
      console.error("Authentication failed:", data.message);
      alert(data.message || "Google authentication failed");
    }
  } catch (error) {
    console.error("Error:", error);
    alert("Something went wrong during Google login");
  } finally {
    // Keep the shimmer fallback visible while navigating and reloading on success.
    if (!isSuccess) {
      setLoading(false);
    }
  }
};