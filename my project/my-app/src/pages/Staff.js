import React, { useState, useEffect } from "react";
import "./Staff.css";
import Button from "../components/Button";
import Modal from "../components/Modal";
import { 
  getStaff, 
  addStaff, 
  deleteStaff 
} from "../services/StaffService";
import {
  getStaffRequests,
  approveStaffRequest,
  declineStaffRequest
} from "../services/AuthServices";

function Staff() {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(false);

  const [staffRequests, setStaffRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestFilter, setRequestFilter] = useState("All");
  const [requestActionMsg, setRequestActionMsg] = useState("");

  const [selectedStaff, setSelectedStaff] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const [search, setSearch] = useState("");

  const [newStaff, setNewStaff] = useState({
    name: "",
    role: "",
    shift: ""
  });

  useEffect(() => {
    loadStaffList();
    loadStaffRequests();
  }, []);

  const loadStaffList = async () => {
    setLoading(true);
    try {
      const response = await getStaff();
      if (response.data) {
        setStaff(response.data);
      }
    } catch (e) {
      console.error("Failed to load staff list from backend database:", e);
    } finally {
      setLoading(false);
    }
  };

  const loadStaffRequests = async () => {
    setRequestsLoading(true);
    try {
      const response = await getStaffRequests();
      if (response.data) {
        setStaffRequests(response.data);
      }
    } catch (e) {
      console.error("Failed to load staff login requests:", e);
    } finally {
      setRequestsLoading(false);
    }
  };

  const handleApproveRequest = async (req) => {
    try {
      const response = await approveStaffRequest(req.id);
      setRequestActionMsg(response?.data?.message || `Approved ${req.fullName || req.username}.`);
      await loadStaffRequests();
      await loadStaffList();
    } catch (e) {
      console.error("Failed to approve staff request:", e);
      alert("Error approving staff request.");
    }
  };

  const handleDeclineRequest = async (req) => {
    if (!window.confirm(`Decline login request for "${req.fullName || req.username}"? They will not be able to log in.`)) {
      return;
    }
    try {
      const response = await declineStaffRequest(req.id);
      setRequestActionMsg(response?.data?.message || `Declined ${req.fullName || req.username}.`);
      await loadStaffRequests();
    } catch (e) {
      console.error("Failed to decline staff request:", e);
      alert("Error declining staff request.");
    }
  };

  const viewStaff = (member) => {
    setSelectedStaff(member);
    setShowModal(true);
  };

  const handleAddStaff = async () => {
    if (
      !newStaff.name ||
      !newStaff.role ||
      !newStaff.shift
    ) {
      alert("Please fill all fields");
      return;
    }

    try {
      const payload = {
        name: newStaff.name,
        role: newStaff.role,
        shift: newStaff.shift,
        department: "General Medicine",
        phone: "123-456-7890",
        email: `${newStaff.name.toLowerCase().replace(/\s+/g, "")}@novacare.com`,
        salary: 45000.00
      };

      const response = await addStaff(payload);
      if (response.data) {
        setStaff([...staff, response.data]);
        setNewStaff({
          name: "",
          role: "",
          shift: ""
        });
        alert("Staff Added Successfully");
      }
    } catch (e) {
      console.error("Failed to add staff to database:", e);
      alert("Error adding staff to backend database.");
    }
  };

  const handleDeleteStaff = async (id) => {
    if (window.confirm("Are you sure you want to delete this staff member?")) {
      try {
        await deleteStaff(id);
        setStaff(staff.filter((item) => item.id !== id));
        alert("Staff Deleted Successfully");
      } catch (e) {
        console.error("Failed to delete staff from database:", e);
        alert("Error deleting staff from backend database.");
      }
    }
  };

  const filteredStaff = staff.filter(
    (member) =>
      (member.name || "")
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      (member.role || "")
        .toLowerCase()
        .includes(search.toLowerCase())
  );

  const pendingRequestsCount = staffRequests.filter(r => r.approvalStatus === "Pending").length;
  const filteredRequests = staffRequests.filter((req) =>
    requestFilter === "All" ? true : req.approvalStatus === requestFilter
  );

  return (
    <div className="staff-page">

      <div className="staff-overlay"></div>

      <div className="staff-content">

        <h1 className="staff-title">
          👨‍⚕️ Hospital Staff Management
        </h1>

        <div className="staff-stats">
          <div className="stat-card">
            <h2>{staff.length}</h2>
            <p>Total Staff</p>
          </div>

          <div className="stat-card">
            <h2>{pendingRequestsCount}</h2>
            <p>Pending Login Requests</p>
          </div>

          <div className="stat-card">
            <h2>{staff.filter(s => (s.role || "").toLowerCase().includes("nurse")).length}</h2>
            <p>Nurses</p>
          </div>

          <div className="stat-card">
            <h2>{staff.filter(s => (s.role || "").toLowerCase().includes("tech")).length}</h2>
            <p>Technicians</p>
          </div>
        </div>

        {/* Staff Login Approval Requests Section */}
        <div className="staff-requests-section">
          <div className="staff-requests-header">
            <div>
              <h2>🛡️ New Staff Login Requests</h2>
              <p>Accept or decline login requests submitted by newly joining staff members.</p>
            </div>
            <div className="request-filter-tabs">
              {["All", "Pending", "Approved", "Declined"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={`request-tab-btn ${requestFilter === tab ? "active" : ""}`}
                  onClick={() => setRequestFilter(tab)}
                >
                  {tab}
                  {tab === "Pending" && pendingRequestsCount > 0 ? ` (${pendingRequestsCount})` : ""}
                </button>
              ))}
            </div>
          </div>

          {requestActionMsg && (
            <div className="request-feedback-banner">
              <span>✅ {requestActionMsg}</span>
              <button type="button" onClick={() => setRequestActionMsg("")}>✕</button>
            </div>
          )}

          {requestsLoading ? (
            <div className="table-loading">Loading staff login requests...</div>
          ) : (
            <div className="staff-table-container" style={{ marginBottom: "40px" }}>
              <table className="staff-table">
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>Username</th>
                    <th>Department</th>
                    <th>Email / Phone</th>
                    <th>Status</th>
                    <th>Admin Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="no-records-cell">
                        No {requestFilter === "All" ? "" : requestFilter.toLowerCase()} staff login requests found.
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.map((req) => (
                      <tr key={req.id}>
                        <td><strong>{req.fullName || req.username}</strong></td>
                        <td>{req.username}</td>
                        <td>{req.department || "General Medicine"}</td>
                        <td>
                          <div>{req.email || "-"}</div>
                          <small style={{ opacity: 0.8 }}>{req.phone || ""}</small>
                        </td>
                        <td>
                          <span className={`approval-badge ${(req.approvalStatus || "Pending").toLowerCase()}`}>
                            {req.approvalStatus || "Pending"}
                          </span>
                        </td>
                        <td>
                          <div className="approval-actions">
                            {req.approvalStatus !== "Approved" && (
                              <button
                                type="button"
                                className="approve-req-btn"
                                onClick={() => handleApproveRequest(req)}
                              >
                                ✓ Accept
                              </button>
                            )}
                            {req.approvalStatus !== "Declined" && (
                              <button
                                type="button"
                                className="decline-req-btn"
                                onClick={() => handleDeclineRequest(req)}
                              >
                                ✕ Decline
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="staff-actions">

          <input
            type="text"
            placeholder="Staff Name"
            value={newStaff.name}
            onChange={(e) =>
              setNewStaff({
                ...newStaff,
                name: e.target.value
              })
            }
          />

          <input
            type="text"
            placeholder="Role"
            value={newStaff.role}
            onChange={(e) =>
              setNewStaff({
                ...newStaff,
                role: e.target.value
              })
            }
          />

          <input
            type="text"
            placeholder="Shift"
            value={newStaff.shift}
            onChange={(e) =>
              setNewStaff({
                ...newStaff,
                shift: e.target.value
              })
            }
          />

          <button
            className="add-staff-btn"
            onClick={handleAddStaff}
          >
            + Add Staff
          </button>

          <input
            type="text"
            placeholder="Search Staff..."
            className="search-box"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

        </div>

        {loading ? (
          <div className="table-loading">Loading staff list...</div>
        ) : (
          <div className="staff-table-container">

            <table className="staff-table">

              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Shift</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredStaff.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="no-records-cell">No staff records found in database.</td>
                  </tr>
                ) : (
                  filteredStaff.map((member) => (
                    <tr key={member.id}>
                      <td>{member.id}</td>
                      <td>{member.name}</td>
                      <td>{member.role}</td>
                      <td>{member.shift}</td>

                      <td>
                        <Button
                          text="View"
                          onClick={() => viewStaff(member)}
                        />

                        <Button
                          text="Delete"
                          type="danger"
                          onClick={() => handleDeleteStaff(member.id)}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>

            </table>

          </div>
        )}

      </div>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Staff Details"
      >
        {selectedStaff && (
          <>
            <p>ID : {selectedStaff.id}</p>
            <p>Name : {selectedStaff.name}</p>
            <p>Role : {selectedStaff.role}</p>
            <p>Shift : {selectedStaff.shift}</p>
            <p>Department : {selectedStaff.department}</p>
            <p>Email : {selectedStaff.email}</p>
          </>
        )}
      </Modal>

    </div>
  );
}

export default Staff;