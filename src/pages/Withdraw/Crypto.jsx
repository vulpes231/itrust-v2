import React, { useEffect, useState } from "react";
import { Col, FormFeedback, Input, Label, Row, Spinner } from "reactstrap";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  disconnectWallet,
  withdrawFund,
} from "../../services/user/transactions";
import { useFormik } from "formik";
import * as Yup from "yup";
import ErrorToast from "../../components/Common/ErrorToast";
import SuccessToast from "../../components/Common/SuccessToast";
import { formatCurrency, getAccessToken } from "../../constants";
import { CenterSpan, CustomSpan, FlexRow } from "../Deposit/DepositUtils";
import { FaDollarSign } from "react-icons/fa";
import { btc, dep, eth, usdcBase, usdt } from "../../assets";
import { IoAlertCircleOutline } from "react-icons/io5";
import Loader from "../../components/Common/Loader";
import ConnectWalletModal from "./ConnectWalletModal";
import ConnectForm from "./ConnectForm";
import ConnectWait from "./ConnectWait";
import { getUserSettings } from "../../services/user/user";
import { BiCoin } from "react-icons/bi";
import { useNavigate } from "react-router-dom";
import numeral from "numeral";
import CurrencySign from "../CurrencySign";
import { useQueryClient } from "@tanstack/react-query";

const Crypto = ({ settings, user }) => {
  const token = getAccessToken();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [error, setError] = useState("");
  const [selectedMode, setSelectedMode] = useState({});
  const [connectModal, setConnectModal] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showWaiting, setShowWaiting] = useState(false);

  const handleShowForm = () => {
    setConnectModal(!connectModal);
    setShowForm(!showForm);
  };

  const { data: userSettings, isLoading: settingsLoading } = useQuery({
    queryFn: getUserSettings,
    queryKey: ["userSettings"],
    enabled: !!token,
    refetchOnMount: "always",
  });

  // console.log(userSettings);

  const handleShowWait = async () => {
    setShowForm(!showForm);
    await queryClient.invalidateQueries({
      queryKey: ["userSettings"],
      refetchType: "active",
    });
  };

  const handleToggle = () => {
    setShowForm(!showForm);
    // setShowWaiting(!showWaiting);
  };

  const handleMode = (asset) => {
    setSelectedMode(asset);
  };

  const closeModal = async () => {
    sessionStorage.removeItem("connectMethod");
    await queryClient.invalidateQueries({
      queryKey: ["userSettings"],
      refetchType: "active",
    });
  };

  const cryptoMutation = useMutation({
    mutationFn: (values) => withdrawFund(values),
    onError: (err) => setError(err.message),
  });

  const disconnectMutation = useMutation({
    mutationFn: disconnectWallet,
    onError: (err) => setError(err.message),
  });

  const data = JSON.parse(sessionStorage.getItem("withdraw") || "{}");

  const cryptoValidation = useFormik({
    enableReinitialize: true,
    initialValues: {
      method: selectedMode?.symbol || "",
      account: "cash",
      network: selectedMode?.network || "",
      amount: data?.amount || "",
      address: "",
    },
    // Remove validationSchema entirely (or leave a minimal one)
    validate: (values) => {
      const errors = {};

      if (!values.method) {
        // We still surface this via setError in onSubmit for consistency,
        // but you can also put it here if you prefer.
      }

      const isWalletConnected = userSettings?.wallet?.isConnected === true;

      // Only require a manual address when the wallet is NOT connected
      if (!isWalletConnected && !values.address?.trim()) {
        errors.address = "Enter Address";
      }

      return errors;
    },
    onSubmit: (values) => {
      if (!values.method) {
        setError("Select cryptocurrency!");
        return;
      }

      const isWalletConnected = userSettings?.wallet?.isConnected === true;

      if (!isWalletConnected && !values.address?.trim()) {
        setError("Enter your wallet address!");
        return;
      }

      console.log("Submitting:", values);

      cryptoMutation.mutate({
        ...values,
        address: isWalletConnected
          ? userSettings?.wallet?.walletName ||
            userSettings?.wallet?.savedWallets?.[0]?.walletName
          : values.address,
      });
    },
    validateOnMount: false, // better to turn this off
  });

  const methods = [
    { id: "btc", label: "Bitcoin", network: "BTC", img: btc, symbol: "BTC" },
    { id: "eth", label: "Ethereum", network: "ERC20", img: eth, symbol: "ETH" },
    {
      id: "usdtErc",
      label: "Tether",
      network: "ERC20",
      img: usdt,
      symbol: "USDT",
    },
    {
      id: "usdtTrc",
      label: "Tether",
      network: "TRC20",
      img: usdt,
      symbol: "USDT",
    },
    {
      id: "usdcErc",
      label: "USDC",
      network: "BASE",
      img: usdcBase,
      symbol: "USDC",
    },
  ];

  const toggleConnect = () => {
    setConnectModal(!connectModal);
  };

  useEffect(() => {
    if (cryptoMutation.isSuccess) {
      const timeout = setTimeout(() => {
        cryptoMutation.reset();
        navigate("/cash");
      }, 3000);
      return () => clearTimeout(timeout);
    }
  }, [cryptoMutation.isSuccess]);

  useEffect(() => {
    if (disconnectMutation.isSuccess) {
      const timeout = setTimeout(() => {
        disconnectMutation.reset();
        window.location.reload();
      }, 3000);
      return () => clearTimeout(timeout);
    }
  }, [disconnectMutation.isSuccess]);

  useEffect(() => {
    if (error) {
      const timeout = setTimeout(() => {
        cryptoMutation.reset();
        disconnectMutation.reset();
        setError("");
      }, 3000);
      return () => clearTimeout(timeout);
    }
  }, [error]);

  // console.log(user?.settings);

  return (
    <Row className="g-3 p-4">
      <div className="pb-3">
        <FlexRow>
          <span
            className="bg-primary d-flex align-items-center justify-content-center"
            style={{
              fontSize: "25px",
              fontWeight: 600,
              color: "#fff",
              width: "48px",
              height: "48px",
              borderRadius: "50%",
            }}
          >
            <FaDollarSign />
          </span>
          <CustomSpan>
            <span
              style={{
                fontSize: "15px",
                fontWeight: 600,

                lineHeight: 2,
              }}
            >
              Cryptocurrency Withdrawal
            </span>
            <span
              style={{
                fontSize: "14px",
                fontWeight: 300,

                // lineHeight: 2,
              }}
              className="text-muted"
            >
              Choose your cryptocurrency and enter wallet address
            </span>
          </CustomSpan>
        </FlexRow>
      </div>
      <Col lg={12}>
        <div className="d-flex align-items-start bg-danger-subtle rounded mx-2 gap-3 mb-3 py-3 px-4">
          <div className="d-flex align-items-center">
            <IoAlertCircleOutline className="text-danger" />
          </div>
          <div className="d-flex align-items-center">
            <ul
              style={{ fontWeight: 300, fontSize: "14px" }}
              className="text-danger mb-0"
            >
              <span style={{ fontWeight: 600, fontSize: "14px" }}>
                Important
              </span>
              <li>Double-check your wallet address before confirming</li>
              <li>
                Sending to wrong address will result in permanent loss of funds
              </li>
              <li>
                Ensure you're using the correct network for the selected
                cryptocurrency
              </li>
              <li>We cannot reverse or refund cryptocurrency transactions</li>
            </ul>
          </div>
        </div>
      </Col>
      <Col lg={12}>
        <div className="px-2">
          <Label className="pb-1" style={{ fontSize: "16px", fontWeight: 600 }}>
            Select Cryptocurrency
          </Label>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "16px",
            }}
            className="pb-3"
          >
            {methods.map((mtd) => {
              return (
                <div
                  style={{
                    borderRadius: "5px",

                    cursor: "pointer",
                  }}
                  key={mtd.id}
                  className={`d-flex align-items-center gap-3 py-1 px-2 border border-2 ${
                    selectedMode.id === mtd.id
                      ? "bg-primary-subtle border-secondary "
                      : ""
                  }`}
                  onClick={() => handleMode(mtd)}
                >
                  <img src={mtd.img} alt="" width={30} />
                  <span className="d-flex flex-column">
                    <span
                      style={{
                        fontSize: "15px",
                        fontWeight: 600,
                        // color: "#495057",
                      }}
                    >
                      {mtd.label}
                    </span>
                    <span
                      style={{
                        fontSize: "14px",
                        fontWeight: 300,
                        // color: "#212529",
                      }}
                      className="text-muted"
                    >
                      {mtd.network}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </Col>
      <Col lg={12}>
        <div className="d-flex align-items-start bg-warning-subtle rounded mx-2 gap-3 mb-3 py-3 px-4">
          <div className="d-flex align-items-center">
            <IoAlertCircleOutline className="text-warning" />
          </div>
          <span
            style={{ fontWeight: 300, fontSize: "14px" }}
            className="text-warning"
          >
            Connect a DEFI wallet to process your crypto withdrawals
          </span>
        </div>
      </Col>

      {/* hide */}

      <div
        className={
          userSettings?.wallet?.isConnected === false
            ? "d-flex flex-column gap-4 mt-3"
            : "d-none"
        }
      >
        <Col>
          <div className="mx-2">
            <button
              style={{ width: "100%" }}
              type="button"
              className="btn btn-primary mb-4"
              onClick={toggleConnect}
            >
              Connect Wallet
            </button>
            <span
              style={{
                fontSize: "14px",

                alignItems: "center",
                display: "flex",
                justifyContent: "center",
              }}
              className="text-muted"
            >
              or enter manually
            </span>
          </div>
        </Col>

        <Col lg={12}>
          <div className="mb-3 px-2">
            <Label for="address" className="form-label">
              {selectedMode?.symbol} Wallet Address
            </Label>
            <Input
              type="text"
              className="form-control"
              placeholder="Enter Address"
              name="address"
              value={cryptoValidation.values.address}
              onBlur={cryptoValidation.handleBlur}
              onChange={cryptoValidation.handleChange}
              invalid={
                cryptoValidation.touched.address &&
                cryptoValidation.errors.address
                  ? true
                  : false
              }
            />
            {cryptoValidation.touched.address &&
            cryptoValidation.errors.address ? (
              <FormFeedback type="invalid">
                {cryptoValidation.errors.address}
              </FormFeedback>
            ) : null}
          </div>
        </Col>
      </div>

      <Col
        style={{
          display:
            userSettings?.wallet?.isConnected === true ? "block" : "none",
        }}
      >
        <div
          className="d-flex align-items-start justify-content-between py-2 px-4 mx-2 my-3"
          style={{
            borderRadius: "6px",
            border: "1px solid #67B173",
            color: "#67B173",
            backgroundColor: "#E8F3EA",
          }}
        >
          <div className="d-flex align-items-center gap-4">
            <BiCoin size={30} />
            <span className="d-flex flex-column">
              <span style={{ fontSize: "16px", fontWeight: 600 }}>
                Connected:{" "}
                {userSettings?.wallet?.savedWallets[0]?.walletName ||
                  userSettings?.wallet?.walletName}
              </span>
              <span
                style={{ fontSize: "14px", fontWeight: 300 }}
                className={selectedMode !== "" ? "d-flex gap-1" : "d-none"}
              >
                <span> {selectedMode?.label}</span> <span>-</span>
                <span className="d-flex gap-1">
                  <span> {selectedMode?.network} Network</span>
                </span>
              </span>
            </span>
          </div>
          <div>
            <button
              style={{
                backgroundColor: "transparent",
                border: "none",
                textDecoration: "underline",
                color: "#F17171",
              }}
              disabled={disconnectMutation.isPending}
              type="button"
              onClick={() => disconnectMutation.mutate()}
            >
              {!disconnectMutation.isPending
                ? " Disconnect Wallet"
                : "Disconnecting..."}
            </button>
          </div>
        </div>
      </Col>

      <Col lg={12}>
        <div className="px-2">
          <span className="d-flex align-items-center justify-content-between">
            <Label
              style={{ fontSize: "16px", color: "495057", fontWeight: 600 }}
            >
              Withdrawal Summary
            </Label>
            {/* <img src="" alt="coin" /> */}
          </span>

          <hr style={{ color: "#dedede" }} />

          <div className="d-flex flex-column gap-2 px-3">
            <span className="d-flex align-items-center justify-content-between">
              <span
                className="text-muted"
                style={{ fontSize: "14px", fontWeight: 300 }}
              >
                Amount to receive
              </span>
              <span
                className="d-flex align-items-center"
                style={{ fontSize: "14px", fontWeight: 600 }}
              >
                <CurrencySign />
                {numeral(data?.amount).format("0,0.00")}
              </span>
            </span>
            <span className="d-flex align-items-center justify-content-between">
              <span
                className="text-muted"
                style={{ fontSize: "14px", fontWeight: 300 }}
              >
                {selectedMode?.symbol} Value
              </span>
              <span style={{ fontSize: "14px", fontWeight: 600 }}>
                0.0015647 {selectedMode?.symbol}
              </span>
            </span>
            <span className="d-flex align-items-center justify-content-between">
              <span
                className="text-muted"
                style={{ fontSize: "14px", fontWeight: 300 }}
              >
                Network Fee
              </span>
              <span
                className="text-success d-flex align-items-center"
                style={{ fontSize: "14px", fontWeight: 600 }}
              >
                <CurrencySign />
                {numeral(0).format("0,0.00")}
              </span>
            </span>
            <span className="d-flex align-items-center justify-content-between">
              <span style={{ fontSize: "14px", fontWeight: 500 }}>
                You will receive
              </span>
              <span
                className="d-flex align-items-center"
                style={{ fontSize: "14px", fontWeight: 600 }}
              >
                <CurrencySign />
                {numeral(data?.amount).format("0,0.00")}
              </span>
            </span>
          </div>
          <hr style={{ color: "#dedede" }} />
        </div>
      </Col>

      <Col lg={12}>
        <div className="d-flex align-items-start bg-primary-subtle rounded py-1 px-3 gap-3 mb-3 mx-2">
          <span>
            <IoAlertCircleOutline className="text-primary" />
          </span>
          <span
            style={{ fontWeight: 300, fontSize: "14px" }}
            className="d-flex flex-column text-primary"
          >
            <span style={{ fontWeight: 500 }}>Processing details</span>
            <ul>
              <li className="d-flex align-items-center">
                Minimum withdrawal: <CurrencySign />
                50
              </li>
              <li>Processing time: 1-60 minutes</li>
              <li>Withdrawals are processed after manual security review</li>
            </ul>
          </span>
        </div>
      </Col>

      <Col lg={12}>
        <CenterSpan>
          <button
            style={{ width: "100%" }}
            onClick={(e) => {
              e.preventDefault();
              cryptoValidation.handleSubmit();
              // return false;
            }}
            type="submit"
            disabled={cryptoMutation.isPending || !selectedMode?.symbol}
            className="btn btn-primary d-flex align-items-center gap-2 justify-content-center"
          >
            {cryptoMutation.isPending && <Spinner size={"sm"} />} Confirm
            Withdrawal
          </button>
          <small className="pb-3" style={{ fontSize: "14px", fontWeight: 300 }}>
            By confirming, you acknowledge that cryptocurrency transactions are
            irreversible and authorize the withdrawal.
          </small>
        </CenterSpan>
      </Col>

      {error && (
        <ErrorToast
          errorMsg={error}
          onClose={() => {
            cryptoMutation.reset();
            setError("");
          }}
        />
      )}
      {cryptoMutation.isSuccess && (
        <SuccessToast
          successMsg={"Withdrawal request submitted."}
          onClose={() => {
            cryptoMutation.reset();
            setError("");
          }}
        />
      )}
      {cryptoMutation.isPending && <Loader />}
      {connectModal && (
        <ConnectWalletModal
          isOpen={connectModal}
          toggle={toggleConnect}
          handleForm={handleShowForm}
        />
      )}

      {showForm && (
        <ConnectForm
          isOpen={showForm}
          toggle={handleToggle}
          proceed={handleShowWait}
        />
      )}
      {userSettings?.wallet?.status === "pending" && (
        <ConnectWait
          isOpen={userSettings?.wallet?.status === "pending"}
          toggle={closeModal}
        />
      )}
    </Row>
  );
};

export default Crypto;
