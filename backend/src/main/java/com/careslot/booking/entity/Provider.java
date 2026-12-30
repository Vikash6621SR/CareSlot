package com.careslot.booking.entity;

import jakarta.persistence.*;
import lombok.*;

import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "providers")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Provider {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(name = "doctor_code", unique = true, length = 30)
    private String doctorCode;

    @Column(nullable = false, length = 120)
    private String specialty;

    @Column(length = 500)
    private String bio;

    @Column(nullable = false)
    @Builder.Default
    private Boolean active = true;

    @Column(name = "upi_id", length = 120)
    private String upiId;

    @Column(name = "account_holder_name", length = 120)
    private String accountHolderName;

    @Column(name = "bank_name", length = 120)
    private String bankName;

    @Column(name = "account_last4", length = 10)
    private String accountLast4;

    @Column(name = "ifsc_code", length = 20)
    private String ifscCode;

    @Column(name = "assistant_name", length = 120)
    private String assistantName;

    @Column(name = "assistant_email", length = 180)
    private String assistantEmail;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
            name = "provider_services",
            joinColumns = @JoinColumn(name = "provider_id"),
            inverseJoinColumns = @JoinColumn(name = "service_id")
    )
    @Builder.Default
    private Set<ServiceItem> services = new HashSet<>();
}
