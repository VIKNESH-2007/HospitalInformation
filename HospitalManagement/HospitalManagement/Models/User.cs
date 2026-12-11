using System;

namespace HospitalAPI.Models
{
    public class User
    {
        public int Id { get; set; }

        public string FullName { get; set; } = "";

        public string Email { get; set; } = "";

        public string Username { get; set; } = "";

        public string Password { get; set; } = "";

        public string Role { get; set; } = "User";

        public string Phone { get; set; } = "";

        public string Department { get; set; } = "";

        public string ApprovalStatus { get; set; } = "Approved"; // Pending, Approved, Declined

        public DateTime CreatedDate { get; set; } = DateTime.Now;
    }
}