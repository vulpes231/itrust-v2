import { APIClient } from "../../helpers/apiHelper";

const api = new APIClient();

async function loginUser(formData) {
  try {
    const response = await api.create("/signin", formData);

    // Axios interceptor has already unwrapped response.data.
    const user = response?.data;
    const token = response?.token;

    if (!token) {
      throw new Error("Login token was not returned by the server.");
    }

    if (!user) {
      throw new Error("User information was not returned by the server.");
    }

    return {
      user,
      token,
      success: response.success,
      message: response.message,
    };
  } catch (error) {
    console.log(error);
    throw error instanceof Error
      ? error
      : new Error(error?.message || "Login failed");
  }
}

export { loginUser };
