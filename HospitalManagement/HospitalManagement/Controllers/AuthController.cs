using System;
using Microsoft.AspNetCore.Mvc;
using HospitalAPI.Data;
using HospitalAPI.Models;
using System.Linq;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.IdentityModel.Tokens;
using System.Text;

namespace HospitalAPI.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly HospitalDbContext _context;

        public AuthController(HospitalDbContext context)
        {
            _context = context;
        }

        // ================= Register =================
        [HttpPost("register")]
        public IActionResult Register([FromBody] User user)
        {
            if (user == null || string.IsNullOrWhiteSpace(user.Username) || string.IsNullOrWhiteSpace(user.Password))
            {
                return BadRequest(new
                {
                    message = "Username and password are required."
                });
            }

            string normalizedUsername = user.Username.Trim();
            if (_context.Users.Any(x => x.Username.Trim().ToLower() == normalizedUsername.ToLower()))
            {
                return BadRequest(new
                {
                    message = "Username already exists"
                });
            }

            user.Username = normalizedUsername;
            user.FullName = (user.FullName ?? "").Trim();
            user.Email = (user.Email ?? "").Trim();
            user.Phone = (user.Phone ?? "").Trim();
            user.Department = (user.Department ?? "").Trim();
            user.CreatedDate = DateTime.Now;

            bool isStaffSignup = string.Equals(user.Role?.Trim(), "Staff", StringComparison.OrdinalIgnoreCase);
            if (isStaffSignup)
            {
                user.Role = "Staff";
                user.ApprovalStatus = "Pending";
                if (string.IsNullOrEmpty(user.Department))
                {
                    user.Department = "General Medicine";
                }
            }
            else
            {
                // Public registration only creates User (Patient) or Staff (pending) accounts
                user.Role = "User";
                user.ApprovalStatus = "Approved";
            }

            _context.Users.Add(user);
            _context.SaveChanges();

            if (isStaffSignup)
            {
                return Ok(new
                {
                    message = "Staff registration request sent to Admin! You can log in once the Admin accepts your request.",
                    approvalStatus = "Pending",
                    role = user.Role
                });
            }

            return Ok(new
            {
                message = "User Registered Successfully",
                approvalStatus = "Approved",
                role = user.Role
            });
        }

        // ================= Login =================
        [HttpPost("login")]
        public IActionResult Login([FromBody] LoginRequest request)
        {
            string usernameInput = (request.Username ?? "").Trim();
            var user = _context.Users.FirstOrDefault(
                x =>
                    x.Username.Trim() == usernameInput &&
                    x.Password == request.Password
            );

            if (user == null)
            {
                return Unauthorized(new
                {
                    message = "Invalid Username or Password"
                });
            }

            // Enforce Admin Approval Gate for Staff (and any non-approved account)
            if (string.Equals(user.ApprovalStatus, "Pending", StringComparison.OrdinalIgnoreCase))
            {
                return StatusCode(403, new
                {
                    message = "Your staff login request is still pending Admin approval. Please wait for the Admin to accept your request.",
                    approvalStatus = "Pending"
                });
            }

            if (string.Equals(user.ApprovalStatus, "Declined", StringComparison.OrdinalIgnoreCase))
            {
                return StatusCode(403, new
                {
                    message = "Your staff login request was declined by the Admin. Access denied.",
                    approvalStatus = "Declined"
                });
            }

            // Generate JWT Token
            var tokenHandler = new JwtSecurityTokenHandler();
            var key = Encoding.UTF8.GetBytes("SuperSecretKey12345678901234567890");
            var tokenDescriptor = new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(new[] {
                    new Claim(ClaimTypes.Name, user.Username),
                    new Claim(ClaimTypes.Role, user.Role)
                }),
                Expires = DateTime.UtcNow.AddDays(7),
                SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(key), SecurityAlgorithms.HmacSha256Signature)
            };
            var token = tokenHandler.CreateToken(tokenDescriptor);
            var tokenString = tokenHandler.WriteToken(token);

            return Ok(new
            {
                message = "Login Successful",
                token = tokenString,
                username = user.Username,
                role = user.Role,
                fullName = user.FullName,
                email = user.Email,
                approvalStatus = user.ApprovalStatus
            });
        }

        // ================= Admin Staff Request Management =================
        [HttpGet("staff-requests")]
        public IActionResult GetStaffRequests()
        {
            var requests = _context.Users
                .Where(u => u.Role == "Staff")
                .OrderBy(u => u.ApprovalStatus == "Pending" ? 0 : (u.ApprovalStatus == "Approved" ? 1 : 2))
                .ThenByDescending(u => u.Id)
                .Select(u => new
                {
                    u.Id,
                    u.FullName,
                    u.Username,
                    u.Email,
                    u.Phone,
                    u.Department,
                    u.Role,
                    u.ApprovalStatus,
                    u.CreatedDate
                })
                .ToList();

            return Ok(requests);
        }

        [HttpPost("staff-requests/{id}/approve")]
        public IActionResult ApproveStaffRequest(int id)
        {
            var user = _context.Users.Find(id);
            if (user == null || user.Role != "Staff")
            {
                return NotFound(new { message = "Staff registration request not found." });
            }

            user.ApprovalStatus = "Approved";

            // Ensure newly approved staff also appears in Hospital Staff directory
            bool existsInStaff = _context.Staff.Any(s =>
                (!string.IsNullOrEmpty(user.Email) && s.Email.ToLower() == user.Email.ToLower()) ||
                (!string.IsNullOrEmpty(user.FullName) && s.Name.ToLower() == user.FullName.ToLower()));

            if (!existsInStaff)
            {
                _context.Staff.Add(new Staff
                {
                    Name = string.IsNullOrWhiteSpace(user.FullName) ? user.Username : user.FullName,
                    Role = "Clinical Staff",
                    Department = string.IsNullOrWhiteSpace(user.Department) ? "General Medicine" : user.Department,
                    Phone = user.Phone ?? "",
                    Email = user.Email ?? "",
                    Shift = "Morning",
                    Salary = 45000.00m
                });
            }

            _context.Reports.Add(new Report
            {
                ReportType = "StaffApproval",
                ReportName = $"Approved Staff Login: {user.Username}",
                GeneratedDate = DateTime.Now,
                GeneratedBy = "Admin",
                Description = $"Admin approved joining staff request for {user.FullName} ({user.Email}).",
                Status = "Approved"
            });

            _context.SaveChanges();

            return Ok(new
            {
                message = $"Staff request for {user.FullName} accepted. They can now log in.",
                id = user.Id,
                approvalStatus = user.ApprovalStatus
            });
        }

        [HttpPost("staff-requests/{id}/decline")]
        public IActionResult DeclineStaffRequest(int id)
        {
            var user = _context.Users.Find(id);
            if (user == null || user.Role != "Staff")
            {
                return NotFound(new { message = "Staff registration request not found." });
            }

            user.ApprovalStatus = "Declined";

            _context.Reports.Add(new Report
            {
                ReportType = "StaffApproval",
                ReportName = $"Declined Staff Login: {user.Username}",
                GeneratedDate = DateTime.Now,
                GeneratedBy = "Admin",
                Description = $"Admin declined joining staff request for {user.FullName} ({user.Email}).",
                Status = "Declined"
            });

            _context.SaveChanges();

            return Ok(new
            {
                message = $"Staff request for {user.FullName} declined. They will not be able to log in.",
                id = user.Id,
                approvalStatus = user.ApprovalStatus
            });
        }
    }

    // ================= Login Request Model =================
    public class LoginRequest
    {
        public string Username { get; set; } = "";

        public string Password { get; set; } = "";
    }
}