import React from "react";
import { Modal, ModalBody, Button } from "reactstrap";
import { MdOutlineWarningAmber } from "react-icons/md";
import { IoClose } from "react-icons/io5";

const ConfirmFeatureModal = ({
  isOpen,
  onClose,
  onConfirm,
  title = "Are you Sure?",
  message = "Are you sure you want to enable this feature?",
  confirmText = "Yes, Enable It!",
  loading = false,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      toggle={loading ? undefined : onClose}
      centered
      size="sm"
      backdrop="static"
      keyboard={!loading}
      contentClassName="border-0 shadow-lg"
    >
      <ModalBody className="position-relative text-center px-4 py-5">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="position-absolute border-0 bg-transparent"
          style={{
            top: "12px",
            right: "14px",
            fontSize: "23px",
            color: "#b5b5b5",
            cursor: "pointer",
          }}
        >
          <IoClose />
        </button>

        {/* Confirmation icon */}
        <div className="mb-4">
          <MdOutlineWarningAmber size={85} style={{ color: "#f0ad4e" }} />
        </div>

        {/* Title */}
        <h4 className="mb-2 fw-semibold" style={{ color: "#495057" }}>
          {title}
        </h4>

        {/* Description */}
        <p
          className="mb-4"
          style={{
            color: "#878a99",
            fontSize: "15px",
            lineHeight: "1.6",
          }}
        >
          {message}
        </p>

        {/* Actions */}
        <div className="d-flex justify-content-center gap-2">
          <Button
            color="primary"
            onClick={onConfirm}
            disabled={loading}
            style={{ minWidth: "125px" }}
          >
            {loading ? "Please wait..." : confirmText}
          </Button>

          <Button color="danger" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
        </div>
      </ModalBody>
    </Modal>
  );
};

export default ConfirmFeatureModal;
