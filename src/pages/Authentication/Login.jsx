import React, { useEffect, useState } from "react";
import {
  Card,
  CardBody,
  Col,
  Container,
  Input,
  Label,
  Row,
  Button,
  Form,
  FormFeedback,
  Alert,
  Spinner,
} from "reactstrap";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import * as Yup from "yup";
import { useFormik } from "formik";
import { loginUser } from "../../services/auth/login";
import withRouter from "../../components/Common/withRouter";
import AuthNav from "./AuthNav";
import { clearSavedInfo } from "../../constants";

const Login = (props) => {
  document.title = "Login - Itrust Investments";
  const [form, setForm] = useState({ email: "", password: "" });
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");
  const [passwordShow, setPasswordShow] = useState(false);

  const mutation = useMutation({
    mutationFn: loginUser,

    onError: (err) => {
      console.log(err);
      setError(err.message);
    },

    onSuccess: (data) => {
      const { user, token } = data;

      // console.log(token);

      const loginType = user?.loginType || "user";
      const isSuperUser = loginType === "superuser";

      const d = new Date();

      const loginTime = `Updated ${d.toLocaleDateString("en-GB")} at ${d.toLocaleTimeString(
        [],
        {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        },
      )}`;

      clearSavedInfo();

      // Always save loginType as a plain string.
      localStorage.setItem("loginType", loginType);

      // Superusers use normal authentication, regardless of 2FA status.
      if (isSuperUser) {
        sessionStorage.setItem("token", token);

        // console.log(sessionStorage.getItem("token"));
        sessionStorage.setItem("user", JSON.stringify(user));
        sessionStorage.setItem("loginType", loginType);

        const expiresAt = Date.now() + 15 * 60 * 60 * 1000;

        sessionStorage.setItem("sessionExpiresAt", String(expiresAt));
        sessionStorage.setItem("lastLogin", JSON.stringify(loginTime));

        window.location.href = "/dashboard";
        return;
      }

      // Banned accounts.
      if (user?.accountStatus?.banned) {
        window.location.href = "/appeal";
        return;
      }

      // Email verification takes priority.
      if (!user?.accountStatus?.emailVerified) {
        sessionStorage.setItem("email_registered", validation.values.email);
        window.location.href = "/verifyemail";
        return;
      }

      // Normal users with activated 2FA must complete verification.
      if (user?.accountStatus?.twoFaActivated) {
        sessionStorage.setItem("token", token);
        sessionStorage.setItem("user", JSON.stringify(user));
        sessionStorage.setItem("loginType", loginType);

        sessionStorage.setItem("pending2FA", "true");

        sessionStorage.removeItem("sessionExpiresAt");

        window.location.href = "/twofactor";
        return;
      }

      // Normal users without 2FA.
      const storage = rememberMe ? localStorage : sessionStorage;

      const expiresAt = Date.now() + 15 * 60 * 60 * 1000;

      storage.setItem("token", token);
      storage.setItem("user", JSON.stringify(user));
      storage.setItem("loginType", loginType);
      storage.setItem("sessionExpiresAt", String(expiresAt));
      storage.setItem("lastLogin", JSON.stringify(loginTime));

      window.location.href = "/dashboard";
    },
  });

  const validation = useFormik({
    enableReinitialize: true,

    initialValues: {
      email: form.email || "",
      password: form.password || "",
    },
    validationSchema: Yup.object({
      email: Yup.string().required("Please Enter Your Email"),
      password: Yup.string().required("Please Enter Your Password"),
    }),
    onSubmit: (values) => {
      if (rememberMe) {
        localStorage.setItem("rememberedEmail", values.email);
      } else {
        localStorage.removeItem("rememberedEmail");
      }

      mutation.mutate({
        ...values,
        rememberMe,
      });
    },
  });

  useEffect(() => {
    const rememberedEmail = localStorage.getItem("rememberedEmail");

    if (rememberedEmail) {
      validation.setFieldValue("email", rememberedEmail);
      setRememberMe(true);
    }
  }, []);

  useEffect(() => {
    if (error) {
      const timeout = setTimeout(() => {
        setError("");
      }, 3000);
      return () => clearTimeout(timeout);
    }
  }, [error]);

  return (
    <React.Fragment>
      <div
        className="auth-page-content d-flex align-items-center justify-content-center"
        style={{ minHeight: "100vh" }}
      >
        <div>
          {" "}
          <AuthNav />
        </div>
        <Container style={{ height: "100%", marginTop: "100px" }} className="">
          <Col className="w-100 mt-3">
            <Card style={{ maxWidth: "500px", margin: "0 auto" }}>
              <CardBody className="p-4">
                <div className="mt-2 d-flex flex-column gap-3 align-items-center justify-content-center">
                  <div>
                    <h3 className="fw-bold">Sign In</h3>
                  </div>
                  <div className="d-flex flex-column align-items-center justify-content-center">
                    <h5 className="text-primary lh-1">Welcome Back!</h5>
                    <p className="text-muted lh-1">Sign in to continue</p>
                  </div>
                </div>
                {error && error ? (
                  <Alert color="danger"> {error} </Alert>
                ) : null}
                <div className="p-2 mt-4">
                  <Form
                    onSubmit={(e) => {
                      e.preventDefault();
                      validation.handleSubmit();
                      return false;
                    }}
                    action="#"
                  >
                    <div className="mb-3">
                      <Label htmlFor="email" className="form-label">
                        Email
                      </Label>
                      <Input
                        name="email"
                        className="form-control"
                        placeholder="Enter email"
                        type="email"
                        onChange={validation.handleChange}
                        onBlur={validation.handleBlur}
                        value={validation.values.email || ""}
                        invalid={
                          validation.touched.email && validation.errors.email
                            ? true
                            : false
                        }
                        autoComplete="username"
                      />
                      {validation.touched.email && validation.errors.email ? (
                        <FormFeedback type="invalid">
                          {validation.errors.email}
                        </FormFeedback>
                      ) : null}
                    </div>

                    <div className="mb-3">
                      <div className="float-end">
                        <Link to="/forgot-password" className="text-muted">
                          Forgot password?
                        </Link>
                      </div>
                      <Label className="form-label" htmlFor="password-input">
                        Password
                      </Label>
                      <div className="position-relative auth-pass-inputgroup mb-3">
                        <Input
                          name="password"
                          value={validation.values.password || ""}
                          type={passwordShow ? "text" : "password"}
                          className="form-control pe-5"
                          placeholder="Enter Password"
                          onChange={validation.handleChange}
                          onBlur={validation.handleBlur}
                          invalid={
                            validation.touched.password &&
                            validation.errors.password
                              ? true
                              : false
                          }
                          autoComplete="current-password"
                        />
                        {validation.touched.password &&
                        validation.errors.password ? (
                          <FormFeedback type="invalid">
                            {validation.errors.password}
                          </FormFeedback>
                        ) : null}
                        <button
                          className="btn btn-link position-absolute end-0 top-0 text-decoration-none text-muted"
                          type="button"
                          id="password-addon"
                          onClick={() => setPasswordShow(!passwordShow)}
                        >
                          <i className="ri-eye-fill align-middle"></i>
                        </button>
                      </div>
                    </div>

                    <div className="form-check">
                      <Input
                        className="form-check-input"
                        type="checkbox"
                        id="auth-remember-check"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                      />

                      <Label
                        className="form-check-label"
                        htmlFor="auth-remember-check"
                      >
                        Remember me
                      </Label>
                    </div>
                    <div className="mt-4">
                      <Button
                        disabled={
                          error ? null : mutation.isPending ? true : false
                        }
                        color="primary"
                        className="btn btn-secondary w-100"
                        type="submit"
                      >
                        {mutation.isPending ? (
                          <Spinner size="sm" className="me-2">
                            {" "}
                            Logging in...
                          </Spinner>
                        ) : null}
                        Sign In
                      </Button>
                    </div>
                  </Form>
                </div>
              </CardBody>
            </Card>

            <div className="mt-4 text-center">
              <p className="mb-0 d-flex align-itesm-center gap-4 justify-content-center">
                Don't have an account?{" "}
                <Link
                  to="/register"
                  className="fw-semibold text-primary text-decoration-underline"
                >
                  {" "}
                  Signup{" "}
                </Link>{" "}
              </p>
            </div>
          </Col>
        </Container>
      </div>
    </React.Fragment>
  );
};

export default withRouter(Login);
